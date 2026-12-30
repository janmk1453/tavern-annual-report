// 2026 年度报告 - 报告界面（13 页）

import { esc, fmtInt, fmtCompact, fmtDuration, fmtHours, dateLabel, clockLabel, pctText, percent, WEEKDAYS, snippet, num } from "./util.js";
import { heatmapHtml, hourBarsHtml, weekdayBarsHtml, monthBarsHtml, galaxySvg, wordCloudHtml, ringHtml, colorFor, branchSvg } from "./charts.js";
import { buildReport } from "./aggregate.js";

const YEAR = Number(globalThis.__AR2026_YEAR__) || 2026;
const CACHE_KEY = "ar2026:report:" + YEAR;
const CACHE_TTL = 1000 * 60 * 60 * 12;
const CACHE_VERSION = 1;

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
    writeCache(report);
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
          <button class="ar-chip" id="ar-refresh" title="重新统计">↻</button>
          <button class="ar-chip" id="ar-close" aria-label="关闭">✕</button>
        </div>
      </header>
      <div class="ar-viewport" id="ar-viewport">
        <div class="ar-track" id="ar-track">${built.pages.join("")}</div>
      </div>
      <footer class="ar-bottom">
        <button class="ar-nav" id="ar-prev" aria-label="上一页">←</button>
        <div class="ar-bottom-mid">
          <span class="ar-count" id="ar-count">01 / ${pad2(total)}</span>
          <span class="ar-swipe-hint" id="ar-swipe-hint">左右滑动翻页</span>
        </div>
        <button class="ar-nav" id="ar-next" aria-label="下一页">→</button>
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

function pCover(r) {
  const t = r.totals;
  return pageShell("cover", `
    <div class="ar-cover">
      <div class="ar-cover-art" aria-hidden="true">
        <i class="ar-orb"></i>
        <i class="ar-orbit ar-orbit-a"></i>
        <i class="ar-orbit ar-orbit-b"></i>
        <i class="ar-orbit ar-orbit-c"></i>
        <b class="ar-star ar-star-a"></b><b class="ar-star ar-star-b"></b><b class="ar-star ar-star-c"></b><b class="ar-star ar-star-d"></b>
      </div>
      <div class="ar-eyebrow">2026 · 平行世界通行报告</div>
      <h1 class="ar-h1">你在 <em>${fmtInt(t.characters)}</em> 个世界里<br>活过这一年</h1>
      <p class="ar-cover-sub">${r.firstTs < Infinity ? dateLabel(r.firstTs) + " — " + dateLabel(r.lastTs) : ""}</p>
      <div class="ar-cover-mini"><span>${fmtCompact(t.messages)} 条消息</span><i>·</i><span>${fmtInt(t.sessions)} 条世界线</span><i>·</i><span>${fmtHours(t.durationMs)}</span></div>
      <div class="ar-cover-hint">← 滑动 · 开始穿越 →</div>
    </div>`, "ar-page-cover");
}
function pUniverse(r) {
  const top = r.characters.slice(0, 5);
  const hero = r.characters[0];
  const yearStart = new Date(r.year, 0, 1).getTime();
  const newWorlds = r.characters.filter((c) => c.createdAt && c.createdAt >= yearStart).length;
  const rows = top.map((c) => ({ label: c.name, value: c.messages, display: fmtInt(c.messages) + " 条", sub: esc("占 " + pctText(percent(c.messages, r.totals.messages)) + " · 活跃 " + c.days + " 天") }));
  const tags = r.tags.slice(0, 24).map((t) => `<span class="ar-tag">${esc(t.tag)}<i>${t.count}</i></span>`).join("");
  return pageShell("universe", `
    <div class="ar-kicker">P1 · 宇宙星图</div>
    <div class="ar-visual ar-visual-galaxy">${galaxySvg(r.characters)}</div>
    <div class="ar-galaxy-tip" id="ar-planet-tip">点击任意星球 · 查看世界档案</div>
    <h2 class="ar-h2">${hero ? esc(hero.name) + " 是这一年<br>最亮的一颗星球" : ""}</h2>
    <p class="ar-lead">${hero ? fmtInt(hero.messages) + " 条消息 · 占全部对话的 " + pctText(percent(hero.messages, r.totals.messages)) + " · 活跃 " + hero.days + " 天" : ""}</p>
    <div class="ar-card">
      <div class="ar-card-title">你踏足的星球</div>
      ${rows.length ? rankRows(rows) : ""}
    </div>
    ${tags ? `<div class="ar-card"><div class="ar-card-title">世界标签</div><div class="ar-tagcloud">${tags}</div>${newWorlds ? `<div class="ar-card-foot">今年新诞生的世界：${newWorlds} 个</div>` : ""}</div>` : ""}`);
}
function pSwipe(r) {
  const t = r.totals;
  const bySwipes = r.characters.slice().sort((a, b) => b.swipes - a.swipes).slice(0, 5).filter((c) => c.swipes > 0);
  const rows = bySwipes.map((c) => ({ label: c.name, value: c.swipes, display: fmtInt(c.swipes) + " 次", sub: esc("重选率 " + pctText(percent(c.swipes, c.messages)) + " · " + fmtInt(c.messages) + " 条消息") }));
  const branches = branchSvg(Math.max(6, Math.min(24, Math.round(Math.log10(Math.max(10, t.swipes)) * 8))));
  return pageShell("swipe", `
    <div class="ar-kicker">P2 · 世界线重选</div>
    <h2 class="ar-h2">你重选了 <em>${fmtInt(t.swipes)}</em> 次<br>世界线</h2>
    <div class="ar-visual ar-visual-branches">${branches}</div>
    <p class="ar-lead">每一次 swipe，都是一次「不，再来一遍」。在 ${fmtInt(t.swipeMessages)} 条被重选过的回复里，你亲手劈出了新的分支。</p>
    <div class="ar-grid3">
      ${statBox(fmtInt(t.swipes), "次重选")}
      ${statBox(pctText(percent(t.swipeMessages, t.charMessages)), "角色回复被重选过")}
      ${statBox(bySwipes[0] ? esc(bySwipes[0].name) : "—", "最常被重选的世界")}
    </div>
    ${rows.length ? `<div class="ar-card"><div class="ar-card-title">世界线重选榜</div>${rankRows(rows)}</div>` : emptyCard("这一年你一次都没有重选过世界线，真是从一而终。")}
    ${r.topSwipe ? `<blockquote class="ar-quote">最执着的一次：同一条回复被重选了 ${r.topSwipe.swipes} 遍 —「${esc(r.topSwipe.text)}」</blockquote>` : ""}`);
}
function pTime(r) {
  return pageShell("time", `
    <div class="ar-kicker">P3 · 穿越时刻表</div>
    <h2 class="ar-h2">你是时间的旅人</h2>
    <p class="ar-lead">横跨 ${fmtInt(r.activeDays)} 天的足迹，最长连续 ${fmtInt(r.maxStreak)} 天没有断开世界线。</p>
    <div class="ar-card">
      <div class="ar-card-title">${r.year} 年 · 每一天</div>
      ${heatmapHtml(r)}
      <div class="ar-heat-legend"><span>少</span><i class="ar-hm-cell ar-hm-lv0"></i><i class="ar-hm-cell ar-hm-lv1"></i><i class="ar-hm-cell ar-hm-lv2"></i><i class="ar-hm-cell ar-hm-lv3"></i><i class="ar-hm-cell ar-hm-lv4"></i><span>多</span></div>
    </div>
    <div class="ar-two">
      <div class="ar-card">
        <div class="ar-card-title">24 小时分布</div>
        ${hourBarsHtml(r.byHour)}
        <div class="ar-card-foot">巅峰时段 ${r.peakHour}:00 · 深夜（0–6 点）占 ${pctText(r.nightShare * 100)}</div>
      </div>
      <div class="ar-card">
        <div class="ar-card-title">一周里的你</div>
        ${weekdayBarsHtml(r.byWeekday, WEEKDAYS)}
        <div class="ar-card-foot">最活跃的是 ${WEEKDAYS[r.peakWeekday]}</div>
      </div>
    </div>
    <div class="ar-card">
      <div class="ar-card-title">${r.year} 年 · 每个月</div>
      ${monthBarsHtml(r.byMonth)}
    </div>
    <div class="ar-grid4">
      ${statBox(fmtInt(r.activeDays), "天有消息")}
      ${statBox(fmtInt(r.maxStreak), "最长连续天数", r.bestStreakStart ? "始于 " + esc(r.bestStreakStart) : "")}
      ${statBox(r.topDay ? esc(r.topDay.day) : "—", "最活跃的一天", r.topDay ? fmtInt(r.topDay.count) + " 条消息" : "")}
      ${statBox(r.firstMessage ? clockLabel(r.firstMessage.ts) : "—", "这一年第一条消息")}
    </div>`);
}

function pModels(r) {
  const t = r.totals;
  const list = r.models.slice(0, 8);
  const rows = list.map((m) => ({
    label: m.name,
    value: m.messages,
    display: fmtInt(m.messages) + " 条",
    sub: esc(fmtInt(m.chars) + " 字 · " + fmtInt(m.tokens) + " tokens · " + fmtDuration(m.durationMs))
  }));
  const apiRows = r.apis.slice(0, 6).map((a) => ({ label: a.name, value: a.messages, display: fmtInt(a.messages) + " 条" }));
  const firstSeen = [];
  const seen = new Set();
  for (const x of r.modelTimeline) {
    if (seen.has(x.model)) continue;
    seen.add(x.model);
    firstSeen.push(x);
  }
  const timeline = firstSeen.slice(0, 8).map((x) => `<li><span>${esc(dateLabel(x.ts))}</span><b>${esc(x.model)}</b></li>`).join("");
  return pageShell("models", `
    <div class="ar-kicker">P4 · 造物主引擎</div>
    <h2 class="ar-h2">你召唤过 <em>${fmtInt(list.length)}</em> 位造物主引擎</h2>
    <p class="ar-lead">模型是驱动世界运转的引擎。${fmtInt(t.modelMessages)} 条消息带着引擎的铭牌，剩下的消失在未记录的时间里。</p>
    ${list.length ? `<div class="ar-card"><div class="ar-card-title">引擎使用排行</div>${rankRows(rows)}</div>` : emptyCard("这些聊天记录里没有留下模型信息。开启酒馆的「保存模型信息」后，下一次报告会更完整。")}
    <div class="ar-two">
      ${apiRows.length ? `<div class="ar-card"><div class="ar-card-title">接入来源</div>${rankRows(apiRows)}</div>` : emptyCard("没有接入来源记录。")}
      ${timeline ? `<div class="ar-card"><div class="ar-card-title">引擎首次登场</div><ul class="ar-timeline">${timeline}</ul></div>` : ""}
    </div>`);
}

function pTokens(r) {
  const t = r.totals;
  const avg = t.tokenMessages ? Math.round(t.tokens / t.tokenMessages) : 0;
  const cacheOk = t.promptTokens > 0;
  return pageShell("tokens", `
    <div class="ar-kicker">P5 · 世界能量</div>
    <h2 class="ar-h2">你消耗了 <em>${fmtCompact(t.tokens)}</em> 点世界能量</h2>
    <p class="ar-lead">tokens 是让世界继续运转的能量。它们由你的文字转化而来，又变成了另一个人的回答。</p>
    <div class="ar-grid4">
      ${statBox(fmtCompact(t.tokens), "tokens 总量", "估算值")}
      ${statBox(fmtInt(avg), "平均每条回复")}
      ${statBox(fmtInt(t.tokenMessages), "条消息带计数", "共 " + fmtInt(t.messages) + " 条")}
      ${statBox(pctText(percent(t.tokenMessages, t.messages)), "覆盖比例")}
    </div>
    ${cacheOk ? `<div class="ar-card ar-cache-card">
      <div class="ar-card-title">能量回收率（Prompt Cache 命中）</div>
      <div class="ar-cache-body">${ringHtml(r.cacheRate)}<div>
        <b>${fmtCompact(t.cachedTokens)} / ${fmtCompact(t.promptTokens)}</b>
        <span>输入 tokens 中有这么多来自缓存。同样的上下文，第二次读几乎是免费的。</span>
      </div></div></div>` : emptyCard("没有 prompt_cache 数据（这项数据仅 TauriTavern 会写入），所以能量回收率无从计算。")}`);
}

function pSpeed(r) {
  const t = r.totals;
  const avg = t.durationCount ? t.durationMs / t.durationCount : 0;
  const ttft = t.ttftCount ? t.ttftMs / t.ttftCount : 0;
  const outPerSec = t.durationMs > 0 ? (t.charMessages / (t.durationMs / 1000)) : 0;
  return pageShell("speed", `
    <div class="ar-kicker">P6 · 世界启动速度</div>
    <h2 class="ar-h2">世界载入，共用了 <em>${fmtHours(t.durationMs)}</em></h2>
    <p class="ar-lead">从你按下回车，到世界重新亮起，模型一共思考了这么久。${fmtInt(t.durationCount)} 次生成被计时。</p>
    <div class="ar-grid4">
      ${statBox(fmtDuration(avg), "平均每次生成")}
      ${statBox(r.fastest ? fmtDuration(r.fastest.dur) : "—", "最快一次", r.fastest ? esc(r.fastest.name) : "")}
      ${statBox(r.slowest ? fmtDuration(r.slowest.dur) : "—", "最慢一次", r.slowest ? esc(r.slowest.name) : "")}
      ${statBox(ttft ? fmtDuration(ttft) : "—", "首字延迟", ttft ? "平均" : "无数据")}
    </div>
    <div class="ar-card">
      <div class="ar-card-title">输出速度</div>
      <div class="ar-big-line"><b>${outPerSec.toFixed(1)}</b><span>字 / 秒（平均）</span></div>
      <div class="ar-card-foot">按「角色回复总字数 ÷ 生成总耗时」估算，未扣除等待首字的时间。</div>
    </div>`);
}

function pMemory(r) {
  const t = r.totals;
  const avgFloor = t.sessions ? Math.round(t.messages / t.sessions) : 0;
  const top = r.sessions.slice(0, 5);
  const rows = top.map((s) => ({
    label: s.charName,
    value: s.messages,
    display: fmtInt(s.messages) + " 条",
    sub: esc((s.parsedCreatedAt ? "建于 " + dateLabel(s.parsedCreatedAt) + " · " : "") + dateLabel(s.firstTs) + " — " + dateLabel(s.lastTs))
  }));
  return pageShell("memory", `
    <div class="ar-kicker">P7 · 记忆与遗忘</div>
    <h2 class="ar-h2">你保存了 <em>${fmtInt(t.sessions)}</em> 条世界线</h2>
    <p class="ar-lead">每条世界线都是一份记忆文件：从某一天开始，停在某一句。</p>
    <div class="ar-grid4">
      ${statBox(fmtInt(t.sessions), "条世界线")}
      ${statBox(fmtInt(avgFloor), "平均每条世界线的消息")}
      ${statBox(fmtInt(t.characters), "个世界")}
      ${statBox(fmtInt(t.messages), "条消息", "已计入报告")}
    </div>
    <div class="ar-card">
      <div class="ar-card-title">最长的世界线 Top 5</div>
      ${rows.length ? rankRows(rows) : `<div class="ar-note">还没有可用的会话。</div>`}
    </div>`);
}

function pUser(r) {
  const t = r.totals;
  const emojis = r.emojis.slice(0, 12).map((e) => `<span class="ar-emoji">${esc(e.emoji)}<i>${e.count}</i></span>`).join("");
  return pageShell("user", `
    <div class="ar-kicker">P8 · 你的化身</div>
    <h2 class="ar-h2">你在这里，说了 <em>${fmtCompact(t.userChars)}</em> 个字</h2>
    <p class="ar-lead">${fmtInt(t.userMessages)} 条消息，平均每条 ${Math.round(r.avgUserChars)} 个字。</p>
    <div class="ar-grid4">
      ${statBox(fmtInt(t.userMessages), "条你的消息")}
      ${statBox(fmtCompact(t.userChars), "个字")}
      ${statBox(Math.round(r.avgUserChars), "平均每条字数")}
      ${statBox(r.longestUser ? fmtInt(r.longestUser.chars) : "—", "最长的一条")}
    </div>
    ${r.longestUser ? `<blockquote class="ar-quote">「${esc(r.longestUser.text)}」<cite>— 你，${esc(dateLabel(r.longestUser.ts))}</cite></blockquote>` : ""}
    <div class="ar-card"><div class="ar-card-title">口头禅</div><div class="ar-wordcloud">${wordCloudHtml(r.words)}</div><div class="ar-card-foot">按出现频率统计的高频词（中文取相邻两字，已过滤常见虚词）。</div></div>
    ${emojis ? `<div class="ar-card"><div class="ar-card-title">常用 emoji</div><div class="ar-emoji-row">${emojis}</div></div>` : ""}`);
}

function pChar(r) {
  const t = r.totals;
  const hasReasoning = t.reasoningCount > 0;
  const reasonTop = r.characters.slice().sort((a, b) => b.reasoningChars - a.reasoningChars).slice(0, 5).filter((c) => c.reasoningChars > 0);
  return pageShell("char", `
    <div class="ar-kicker">P9 · 角色与内心戏</div>
    <h2 class="ar-h2">角色们一共说了 <em>${fmtCompact(t.charChars)}</em> 个字</h2>
    <p class="ar-lead">${fmtInt(t.charMessages)} 条回复，平均每条 ${Math.round(r.avgCharChars)} 个字。${hasReasoning ? "其中还藏着模型没说完的内心戏。" : ""}</p>
    <div class="ar-grid4">
      ${statBox(fmtInt(t.charMessages), "条角色消息")}
      ${statBox(fmtCompact(t.charChars), "个字")}
      ${statBox(Math.round(r.avgCharChars), "平均每条字数")}
      ${statBox(hasReasoning ? fmtCompact(t.reasoningChars) : "—", "内心戏字数", hasReasoning ? fmtInt(t.reasoningCount) + " 条带思考" : "无数据")}
    </div>
    ${r.longestChar ? `<blockquote class="ar-quote">「${esc(r.longestChar.text)}」<cite>— ${esc(r.longestChar.name || "角色")}，${esc(dateLabel(r.longestChar.ts))}</cite></blockquote>` : ""}
    ${reasonTop.length ? `<div class="ar-card"><div class="ar-card-title">内心戏最多的世界</div>${rankRows(reasonTop.map((c) => ({ label: c.name, value: c.reasoningChars, display: fmtCompact(c.reasoningChars) + " 字" })))}</div>` : ""}`);
}

function pGroup(r) {
  const t = r.totals;
  if (!r.groups.length) {
    return pageShell("group", `
      <div class="ar-kicker">P10 · 联合宇宙</div>
      <h2 class="ar-h2">今年没有群聊</h2>
      <p class="ar-lead">联合宇宙还空着。等你把几个角色凑进同一个群聊，这里就会热闹起来。</p>`);
  }
  const groups = r.groups.slice(0, 5);
  const rows = groups.map((g) => ({
    label: g.name,
    value: g.messages,
    display: fmtInt(g.messages) + " 条",
    sub: esc(g.members + " 位成员 · " + fmtInt(g.chars) + " 字 · " + dateLabel(g.firstTs) + " — " + dateLabel(g.lastTs))
  }));
  const topG = groups[0];
  const speakers = (topG.speakers || []).slice(0, 8).map((s) => ({ label: s.name, value: s.count, display: fmtInt(s.count) + " 条" }));
  return pageShell("group", `
    <div class="ar-kicker">P10 · 联合宇宙</div>
    <h2 class="ar-h2">你的群聊，一共 <em>${fmtInt(r.groupMessages)}</em> 条消息</h2>
    <p class="ar-lead">在这里，好几个世界挤在同一张桌子上说话。</p>
    <div class="ar-grid4">
      ${statBox(fmtInt(r.groups.length), "个群聊")}
      ${statBox(fmtInt(t.groupMembers), "位群成员", "按群内名单累加")}
      ${statBox(fmtInt(r.groupMessages), "条群聊消息")}
      ${statBox(pctText(percent(r.groupMessages, t.messages)), "占全部消息")}
    </div>
    <div class="ar-card"><div class="ar-card-title">群聊活跃度</div>${rankRows(rows)}</div>
    ${speakers.length ? `<div class="ar-card"><div class="ar-card-title">「${esc(topG.name)}」里谁在说话</div>${rankRows(speakers)}</div>` : ""}`);
}

function pBadges(r) {
  const badges = r.badges.map((b) => `<div class="ar-badge"><b>${esc(b.name)}</b><span>${esc(b.desc)}</span></div>`).join("");
  const milestones = r.milestones.map((m) => `<li><span>第 ${fmtInt(m.count)} 条</span><b>${esc(m.name || "你")}：${esc(m.text)}</b></li>`).join("");
  return pageShell("badges", `
    <div class="ar-kicker">P11 · 年度成就</div>
    <h2 class="ar-h2">你的年度珍宝柜</h2>
    <p class="ar-lead">这些徽章不是头衔，只是记录：这一年你确实这样活过。</p>
    ${badges ? `<div class="ar-badge-grid">${badges}</div>` : emptyCard("今年的数据还不足以解锁徽章。")}
    ${milestones ? `<div class="ar-card"><div class="ar-card-title">里程碑</div><ul class="ar-timeline">${milestones}</ul></div>` : ""}`);
}

function pFinal(r) {
  const t = r.totals;
  const keywords = r.words.slice(0, 6).map((w) => w.word).join(" · ");
  return pageShell("final", `
    <div class="ar-kicker">P12 · 片尾</div>
    <div class="ar-identity">
      <span>你的年度称号</span>
      <b>${esc(r.identity.title)}</b>
      <em>${esc(r.identity.why)}</em>
    </div>
    ${keywords ? `<div class="ar-keywords">年度关键词：${esc(keywords)}</div>` : ""}
    <h2 class="ar-h2">2027，世界线继续</h2>
    <p class="ar-lead">${fmtInt(t.messages)} 条消息、${fmtInt(t.sessions)} 条世界线、${fmtInt(t.characters)} 个世界，都被你留在了 ${r.year} 年。明年见。</p>
    <div class="ar-final-actions">
      <button class="ar-chip ar-chip-strong" id="ar-share">保存分享卡</button>
      <button class="ar-chip" id="ar-finish">回到酒馆</button>
    </div>
    <div class="ar-card">
      <div class="ar-card-title">数据说明</div>
      <ul class="ar-notes">
        <li>统计范围：${r.year} 年，${fmtInt(t.characters)} 个角色卡、${fmtInt(t.sessions)} 条会话、${fmtInt(t.messages)} 条消息。</li>
        <li>模型信息覆盖 ${pctText(r.coverage.model * 100)}，token 计数覆盖 ${pctText(r.coverage.token * 100)}，生成耗时覆盖 ${pctText(r.coverage.duration * 100)}。</li>
        <li>token 来自酒馆本地记录的 tokenizer 估算，不代表真实账单。</li>
        <li>报告完全在本地生成，不联网、不上传；只有本机数据参与统计。</li>
      </ul>
    </div>`);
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
  g.addColorStop(0, "#0a0a1e");
  g.addColorStop(0.5, "#1b1246");
  g.addColorStop(1, "#08202e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  let seed = 20260101;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 260; i++) {
    ctx.globalAlpha = 0.15 + rnd() * 0.7;
    ctx.fillStyle = rnd() > 0.75 ? "#a78bfa" : "#ffffff";
    const x = rnd() * W;
    const y = rnd() * H;
    const s = rnd() * 2.4 + 0.6;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#a78bfa";
  ctx.font = "bold 36px system-ui, -apple-system, sans-serif";
  ctx.fillText("2026 · 平行世界通行报告", 80, 130);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 112px system-ui, -apple-system, sans-serif";
  ctx.fillText(r.identity.title, 80, 300);
  ctx.fillStyle = "#c4b5fd";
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
    ctx.fillStyle = "#a5b4fc";
    ctx.font = "36px system-ui, -apple-system, sans-serif";
    ctx.fillText(stats[i][1], x, y + 56);
  }
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "44px system-ui, -apple-system, sans-serif";
  ctx.fillText(`这一年，你在 ${fmtInt(t.characters)} 个世界里活过。`, 80, 1180);
  ctx.fillStyle = "#7dd3fc";
  ctx.font = "34px system-ui, -apple-system, sans-serif";
  ctx.fillText("2027，世界线继续。", 80, 1250);
  ctx.fillStyle = "#64748b";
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