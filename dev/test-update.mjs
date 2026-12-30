// 开发用：更新检查与自更新逻辑测试（node dev/test-update.mjs）
import assert from "node:assert/strict";
import { folderFromModuleUrl, extensionFolderName, extensionScopeFromList, scopeCandidates, updateStatusFromVersion, checkForUpdate, applyUpdate } from "../src/update.js";

// 路径解析：本地与全局扩展目录都能拿到目录名
assert.equal(folderFromModuleUrl("http://127.0.0.1:8000/scripts/extensions/third-party/2026-log/index.js"), "2026-log");
assert.equal(folderFromModuleUrl("http://127.0.0.1:8000/scripts/extensions/custom-name/index.js?v=2"), "custom-name");
assert.equal(folderFromModuleUrl("file:///D:/x/src/update.js"), "");
assert.equal(extensionFolderName("third-party/2026-log"), "");
assert.equal(extensionFolderName("third-party/2026-log", "2026-log"), "2026-log");
assert.equal(extensionFolderName("/2026-log/", "2026-log"), "2026-log");

const found = extensionScopeFromList([{ type: "local", name: "third-party/tavern-annual-report" }]);
assert.deepEqual(found, { name: "tavern-annual-report", global: false });
assert.equal(extensionScopeFromList([{ type: "local", name: "third-party/other" }]), null);
assert.deepEqual(scopeCandidates(found, null), [found]);
assert.deepEqual(scopeCandidates(null, { name: "x", global: true }), [{ name: "x", global: true }]);
assert.deepEqual(scopeCandidates(null, null), [{ name: "tavern-annual-report", global: false }, { name: "tavern-annual-report", global: true }]);

assert.equal(updateStatusFromVersion(null), null);
assert.equal(updateStatusFromVersion({ currentBranchName: "", currentCommitHash: "", isUpToDate: true }), null);
assert.deepEqual(updateStatusFromVersion({ currentBranchName: "main", currentCommitHash: "abc123", isUpToDate: false }), { branch: "main", sha: "abc123", isUpToDate: false });

const realFetch = globalThis.fetch;
const realST = globalThis.SillyTavern;
let calls = [];
function mockFetch(handlers) {
  calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    const h = handlers[url] || handlers["*"];
    if (typeof h === "function") return h(url, options);
    if (!h) throw new Error("unexpected fetch " + url);
    return { ok: h.status ? h.status < 400 : true, status: h.status || 200, json: async () => h.json };
  };
}
globalThis.SillyTavern = { getContext: () => ({ getRequestHeaders: () => ({ "Content-Type": "application/json", "X-CSRF-Token": "t" }), extensions: [{ name: "third-party/tavern-annual-report", type: "local" }] }) };

try {
  // main 落后：有更新，位置为 local 目录
  mockFetch({
    "/api/extensions/discover": { json: [{ type: "local", name: "third-party/tavern-annual-report" }] },
    "/api/extensions/version": { json: { currentBranchName: "main", currentCommitHash: "abc123", isUpToDate: false } },
  });
  let res = await checkForUpdate();
  assert.deepEqual(res, { scope: { name: "tavern-annual-report", global: false }, commit: "abc123" });
  assert.equal(calls.filter(c => c.url === "/api/extensions/version").length, 1);
  assert.deepEqual(JSON.parse(calls.find(c => c.url === "/api/extensions/version").options.body), { extensionName: "tavern-annual-report", global: false });

  // 已是最新 / dev 分支 / 非 Git：全部静默返回 null
  for (const json of [
    { currentBranchName: "main", currentCommitHash: "abc123", isUpToDate: true },
    { currentBranchName: "dev", currentCommitHash: "abc123", isUpToDate: false },
    { currentBranchName: "", currentCommitHash: "", isUpToDate: true },
  ]) {
    mockFetch({ "/api/extensions/discover": { json: [{ type: "local", name: "third-party/tavern-annual-report" }] }, "/api/extensions/version": { json } });
    assert.equal(await checkForUpdate(), null);
  }

  // discover 失败：用 ctx.extensions 的 local 提示只试一次 version
  mockFetch({ "/api/extensions/discover": { status: 500, json: {} }, "/api/extensions/version": { json: { currentBranchName: "main", currentCommitHash: "abc123", isUpToDate: false } } });
  res = await checkForUpdate();
  assert.equal(res.commit, "abc123");
  assert.equal(calls.filter(c => c.url === "/api/extensions/version").length, 1);

  // 网络失败：null 且不抛错
  mockFetch({ "*": () => { throw new TypeError("fetch failed"); } });
  assert.equal(await checkForUpdate(), null);

  // 自更新：接口返回 isUpToDate=false 才算拉取了新提交
  mockFetch({ "/api/extensions/update": { json: { shortCommitHash: "def5678", isUpToDate: false } } });
  res = await applyUpdate({ name: "tavern-annual-report", global: false });
  assert.deepEqual(res, { ok: true, changed: true, commit: "def5678", message: "" });
  mockFetch({ "/api/extensions/update": { json: { shortCommitHash: "def5678", isUpToDate: true } } });
  res = await applyUpdate({ name: "tavern-annual-report", global: false });
  assert.equal(res.ok, true);
  assert.equal(res.changed, false);
  mockFetch({ "/api/extensions/update": { status: 500, json: {} } });
  res = await applyUpdate({ name: "tavern-annual-report", global: false });
  assert.equal(res.ok, false);
  mockFetch({ "/api/extensions/update": () => { throw new TypeError("offline"); } });
  res = await applyUpdate({ name: "tavern-annual-report", global: false });
  assert.equal(res.ok, false);
  console.log("update tests passed");
} finally {
  globalThis.fetch = realFetch;
  if (realST === undefined) delete globalThis.SillyTavern; else globalThis.SillyTavern = realST;
}
