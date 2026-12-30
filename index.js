// 2026 年度报告 - 扩展入口（SillyTavern / TauriTavern）

import { openReport } from "./src/report.js";
import { checkForUpdate, applyUpdate } from "./src/update.js";

const MENU_ID = "ar2026-menu-item";
const SETTINGS_ID = "ar2026-settings-block";
const UPDATE_BTN_ID = "ar2026-update-btn";
const UPDATE_CHECK_DELAY_MS = 1500;

let pendingUpdate = null;
let updatePhase = "idle";
let updateCheckScheduled = false;

function makeMenuItem() {
  const item = document.createElement("div");
  item.id = MENU_ID;
  item.className = "extension_menu_item interactable ar2026-menu-item";
  item.title = "查看 2026 年度报告";
  item.innerHTML = `<span class="ar2026-menu-ico">✦</span><span>2026 年度报告</span>`;
  item.addEventListener("click", (ev) => {
    ev.preventDefault();
    openReport();
  });
  return item;
}

// 只在值真正变化时写 DOM：MutationObserver 会监听整个 body，重复写文本节点会造成死循环
function toggleClassIfChanged(el, name, on) {
  if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on);
}

function setAttrIfChanged(el, name, value) {
  if (value === null || value === undefined) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
  } else if (el.getAttribute(name) !== String(value)) {
    el.setAttribute(name, String(value));
  }
}

function syncUpdateUi() {
  const block = document.getElementById(SETTINGS_ID);
  const btn = document.getElementById(UPDATE_BTN_ID);
  if (!block || !btn) return;
  const show = !!pendingUpdate;
  const busy = updatePhase === "updating";
  toggleClassIfChanged(block, "has-update", show);
  if (btn.hidden !== !show) btn.hidden = !show;
  if (btn.disabled !== busy) btn.disabled = busy;
  toggleClassIfChanged(btn, "is-busy", busy);
  toggleClassIfChanged(btn, "is-failed", updatePhase === "failed");
  if (!show) {
    if (btn.textContent !== "更新") btn.textContent = "更新";
    setAttrIfChanged(btn, "title", null);
    setAttrIfChanged(btn, "aria-busy", null);
    return;
  }
  const short = pendingUpdate.commit ? pendingUpdate.commit.slice(0, 7) : "";
  if (busy) {
    if (btn.textContent !== "更新中…") btn.textContent = "更新中…";
    setAttrIfChanged(btn, "title", "正在从 main 拉取最新版本");
    setAttrIfChanged(btn, "aria-busy", "true");
  } else if (updatePhase === "failed") {
    if (btn.textContent !== "更新失败，重试") btn.textContent = "更新失败，重试";
    setAttrIfChanged(btn, "title", "更新没有成功，点击重试");
    setAttrIfChanged(btn, "aria-busy", null);
  } else {
    if (btn.textContent !== "更新") btn.textContent = "更新";
    setAttrIfChanged(btn, "title", "发现 main 分支新版本" + (short ? "（当前 " + short + "）" : "") + "，点击更新并刷新");
    setAttrIfChanged(btn, "aria-busy", null);
  }
}

async function onUpdateClick(ev) {
  if (ev) ev.preventDefault();
  if (!pendingUpdate || updatePhase === "updating") return;
  updatePhase = "updating";
  syncUpdateUi();
  const target = pendingUpdate;
  const result = await applyUpdate(target.scope);
  if (result && result.ok) {
    pendingUpdate = null;
    updatePhase = "idle";
    const btn = document.getElementById(UPDATE_BTN_ID);
    if (btn) {
      btn.hidden = false;
      btn.disabled = true;
      btn.classList.remove("is-busy");
      btn.textContent = "更新完成，正在刷新…";
      btn.title = result.commit ? "已更新到 " + result.commit + "，正在刷新页面" : "已更新，正在刷新页面";
    }
    window.setTimeout(() => {
      try { window.location.reload(); } catch (e) {}
    }, 400);
    return;
  }
  updatePhase = "failed";
  syncUpdateUi();
}

function makeSettingsBlock() {
  const block = document.createElement("div");
  block.id = SETTINGS_ID;
  block.className = "ar2026-settings";
  block.innerHTML = `
    <div class="ar2026-settings-inner">
      <div class="ar2026-settings-text">
        <b>2026 年度报告</b>
        <span>把这一年的聊天记录，做成一册可以翻阅的平行世界通行报告。</span>
      </div>
      <div class="ar2026-settings-actions">
        <button class="menu_button ar2026-update-btn" id="${UPDATE_BTN_ID}" type="button" hidden>更新</button>
        <button class="menu_button ar2026-open-btn" id="ar2026-open-btn" type="button">打开报告</button>
      </div>
    </div>`;
  const btn = block.querySelector("#ar2026-open-btn");
  if (btn) btn.addEventListener("click", (ev) => { ev.preventDefault(); openReport(); });
  const updateBtn = block.querySelector("#" + UPDATE_BTN_ID);
  if (updateBtn) updateBtn.addEventListener("click", onUpdateClick);
  return block;
}

function ensureUI() {
  const menu = document.getElementById("extensionsMenu");
  if (menu && !document.getElementById(MENU_ID)) menu.appendChild(makeMenuItem());
  const settings = document.getElementById("extensions_settings2") || document.getElementById("extensions_settings");
  if (settings && !document.getElementById(SETTINGS_ID)) settings.appendChild(makeSettingsBlock());
  syncUpdateUi();
}

// 启动后静默检查一次：无更新、非 Git 安装或任何失败都保持安静，只有确实落后 main 才点亮按钮
async function runStartupUpdateCheck() {
  try {
    const found = await checkForUpdate();
    if (!found) return;
    pendingUpdate = found;
    updatePhase = "idle";
    syncUpdateUi();
  } catch (e) {}
}

function boot() {
  ensureUI();
  let tries = 0;
  const timer = window.setInterval(() => {
    ensureUI();
    tries++;
    if (tries > 60) window.clearInterval(timer);
  }, 500);
  try {
    const obs = new MutationObserver(() => {
      if (!document.getElementById(MENU_ID) || !document.getElementById(SETTINGS_ID)) ensureUI();
    });
    obs.observe(document.body, { childList: true, subtree: true });
    window.setTimeout(() => obs.disconnect(), 30000);
  } catch (e) {}
  if (!updateCheckScheduled) {
    updateCheckScheduled = true;
    window.setTimeout(() => { runStartupUpdateCheck().catch(() => {}); }, UPDATE_CHECK_DELAY_MS);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
