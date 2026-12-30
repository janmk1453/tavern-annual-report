// 2026 年度报告 - 数据采集（SillyTavern / TauriTavern 通用接口）

function getContext() {
  try {
    const st = globalThis.SillyTavern;
    if (st && typeof st.getContext === "function") return st.getContext() || {};
  } catch (e) {}
  return {};
}

function getRequestHeaders() {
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

export async function apiPost(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: getRequestHeaders(),
    body: JSON.stringify(body || {}),
    cache: "no-store"
  });
  if (!res.ok) throw new Error(url + " 请求失败（" + res.status + "）");
  const text = await res.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch (e) { return text; }
}

export async function listCharacters() {
  try {
    const data = await apiPost("/api/characters/all", {});
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}

export async function listGroups() {
  try {
    const data = await apiPost("/api/groups/all", {});
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}

export async function listCharacterChats(avatar) {
  try {
    const data = await apiPost("/api/characters/chats", { avatar_url: avatar });
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}

export async function getChat(avatar, fileName) {
  const name = String(fileName || "");
  if (!name) return [];
  const base = name.replace(/\.jsonl$/i, "");
  const candidates = base === name ? [name, name + ".jsonl"] : [base, name];
  for (const file_name of candidates) {
    try {
      const data = await apiPost("/api/chats/get", { avatar_url: avatar, file_name });
      if (Array.isArray(data) && data.length) return data;
    } catch (e) {}
  }
  return [];
}

export async function getGroupChat(id) {
  try {
    const data = await apiPost("/api/chats/group/get", { id: id });
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}
