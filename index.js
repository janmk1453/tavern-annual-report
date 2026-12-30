// 2026 年度报告 - 扩展入口（SillyTavern / TauriTavern）

import { openReport } from "./src/report.js";

const MENU_ID = "ar2026-menu-item";
const SETTINGS_ID = "ar2026-settings-block";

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
      <button class="menu_button ar2026-open-btn" id="ar2026-open-btn" type="button">打开报告</button>
    </div>`;
  const btn = block.querySelector("#ar2026-open-btn");
  if (btn) btn.addEventListener("click", (ev) => { ev.preventDefault(); openReport(); });
  return block;
}

function ensureUI() {
  const menu = document.getElementById("extensionsMenu");
  if (menu && !document.getElementById(MENU_ID)) menu.appendChild(makeMenuItem());
  const settings = document.getElementById("extensions_settings2") || document.getElementById("extensions_settings");
  if (settings && !document.getElementById(SETTINGS_ID)) settings.appendChild(makeSettingsBlock());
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
    const obs = new MutationObserver(() => ensureUI());
    obs.observe(document.body, { childList: true, subtree: true });
    window.setTimeout(() => obs.disconnect(), 30000);
  } catch (e) {}
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
