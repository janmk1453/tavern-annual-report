// 2026 年度报告 - 启动时静默检查 main 更新，并调用酒馆接口自更新
// 只依赖酒馆内置的扩展管理接口；检查失败不提示、不打扰。

const DEFAULT_FOLDER = "tavern-annual-report";
const UPDATE_BRANCH = "main";
const LOCAL_TIMEOUT_MS = 15000;
const UPDATE_TIMEOUT_MS = 60000;

function getContext() {
  try {
    const st = globalThis.SillyTavern;
    if (st && typeof st.getContext === "function") return st.getContext() || {};
  } catch (e) {}
  return {};
}

function baseRequestHeaders() {
  const base = { "Content-Type": "application/json" };
  try {
    const ctx = getContext();
    if (typeof ctx.getRequestHeaders === "function") {
      const h = ctx.getRequestHeaders() || {};
      return Object.assign(base, h);
    }
    if (ctx.token) return Object.assign(base, { "X-CSRF-Token": ctx.token });
  } catch (e) {}
  return base;
}

async function requestHeaders() {
  const headers = baseRequestHeaders();
  const hasToken = Object.keys(headers).some((k) => k.toLowerCase() === "x-csrf-token" && headers[k]);
  if (hasToken) return headers;
  try {
    const res = await fetch("/csrf-token", { method: "GET", cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data && data.token) headers["X-CSRF-Token"] = data.token;
    }
  } catch (e) {}
  return headers;
}

async function fetchWithTimeout(url, options, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, ms);
  try {
    return await fetch(url, Object.assign({ cache: "no-store" }, options || {}, { signal: ctrl.signal }));
  } finally {
    clearTimeout(timer);
  }
}

// 从本扩展脚本的加载路径取出目录名（兼容用户自定的扩展文件夹名）
export function folderFromModuleUrl(url) {
  try {
    const u = new URL(url, "http://localhost/");
    const m = u.pathname.match(/\/scripts\/extensions\/(?:third-party\/)?([^/]+)\/[^/]+$/);
    if (m) return decodeURIComponent(m[1]);
  } catch (e) {}
  return "";
}

export function extensionFolderName(value, folder = DEFAULT_FOLDER) {
  let name = String(value || "").trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (!name) return "";
  if (name === "third-party" || name.startsWith("third-party/")) name = name.slice("third-party/".length);
  const base = name.split("/").filter(Boolean).pop() || "";
  return base === folder ? base : "";
}

export function extensionScopeFromList(list, folder = DEFAULT_FOLDER) {
  if (!Array.isArray(list)) return null;
  for (const item of list) {
    const name = extensionFolderName(item && item.name, folder);
    if (!name) continue;
    return { name, global: String((item && item.type) || "").toLowerCase() === "global" };
  }
  return null;
}

function extensionScopeHint(folder) {
  try {
    const ctx = getContext();
    const list = Array.isArray(ctx.extensions) ? ctx.extensions : [];
    for (const item of list) {
      const raw = typeof item === "string" ? item : (item && item.name);
      const name = extensionFolderName(raw, folder);
      if (!name) continue;
      const type = String((item && item.type) || "").toLowerCase();
      return { name, global: type === "global" ? true : type === "local" ? false : null };
    }
  } catch (e) {}
  return null;
}

export function scopeCandidates(found, hint, folder = DEFAULT_FOLDER) {
  if (found) return [found];
  const name = (hint && hint.name) || folder;
  const globals = hint && typeof hint.global === "boolean" ? [hint.global] : [false, true];
  return globals.map((global) => ({ name, global }));
}

async function discoverExtensionScope(folder, headers) {
  try {
    const res = await fetchWithTimeout("/api/extensions/discover", { method: "GET", headers }, LOCAL_TIMEOUT_MS);
    if (!res.ok) return null;
    return extensionScopeFromList(await res.json(), folder);
  } catch (e) {
    return null;
  }
}

// 把 /api/extensions/version 的响应收敛成稳定结构；非 Git 安装返回 null
export function updateStatusFromVersion(data) {
  if (!data || typeof data !== "object") return null;
  const branch = String(data.currentBranchName || "").trim();
  const sha = String(data.currentCommitHash || "").trim();
  if (!branch || !sha) return null;
  const isUpToDate = typeof data.isUpToDate === "boolean" ? data.isUpToDate : null;
  return { branch, sha, isUpToDate };
}

async function readVersion(scope, headers) {
  const res = await fetchWithTimeout("/api/extensions/version", {
    method: "POST",
    headers,
    body: JSON.stringify({ extensionName: scope.name, global: !!scope.global }),
  }, LOCAL_TIMEOUT_MS);
  if (!res.ok) return null;
  let data = null;
  try { data = await res.json(); } catch (e) { return null; }
  return updateStatusFromVersion(data);
}

async function findLocalState() {
  const folder = folderFromModuleUrl(import.meta.url) || DEFAULT_FOLDER;
  const headers = await requestHeaders();
  const found = await discoverExtensionScope(folder, headers);
  const hint = found ? null : extensionScopeHint(folder);
  for (const scope of scopeCandidates(found, hint, folder)) {
    try {
      const status = await readVersion(scope, headers);
      if (status) return { scope, status };
    } catch (e) {}
  }
  return null;
}

/**
 * 检查本扩展在 main 分支是否落后。
 * 只检查 main；非 main 安装、非 Git 安装、非最新、接口不可用或网络失败都返回 null。
 */
export async function checkForUpdate() {
  try {
    const local = await findLocalState();
    if (!local) return null;
    const { scope, status } = local;
    if (status.branch !== UPDATE_BRANCH) return null;
    if (status.isUpToDate !== false) return null;
    return { scope, commit: status.sha };
  } catch (e) {
    return null;
  }
}

/** 调用酒馆扩展管理接口拉取当前分支最新提交；不抛错，失败由按钮转为重试态。 */
export async function applyUpdate(scope) {
  if (!scope || !scope.name) return { ok: false, changed: false, message: "missing scope" };
  try {
    const headers = await requestHeaders();
    const res = await fetchWithTimeout("/api/extensions/update", {
      method: "POST",
      headers,
      body: JSON.stringify({ extensionName: scope.name, global: !!scope.global }),
    }, UPDATE_TIMEOUT_MS);
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) return { ok: false, changed: false, message: "HTTP " + res.status };
    if (!data || typeof data.isUpToDate !== "boolean") return { ok: false, changed: false, message: "bad response" };
    return { ok: true, changed: data.isUpToDate === false, commit: String(data.shortCommitHash || "").trim(), message: "" };
  } catch (e) {
    return { ok: false, changed: false, message: e && e.name === "AbortError" ? "timeout" : String((e && e.message) || e) };
  }
}
