// 开发用：词频只统计「用户在输入框手打发出」的消息（node dev/test-word-filter.mjs）
import { Aggregator } from "../src/aggregate.js";
const agg = new Aggregator(2026);
const ts = new Date(2026, 5, 1, 12, 0, 0).toISOString();
const typed = (mes, extra = {}, fields = {}) => ({ name: "你", is_user: true, is_system: false, send_date: ts, mes, extra: { isSmallSys: false, ...extra }, ...fields });
const messages = [
  // 输入框手打：SillyTavern sendMessageAsUser 的真实形态
  typed("继续继续", { token_count: 4 }),
  // 系统 / 旁白 / compact 命令：不计
  { name: "User", is_user: true, is_system: true, send_date: ts, mes: "注入系统的词语", extra: { isSmallSys: false } },
  typed("旁白注入内容", { isSmallSys: false, type: "narrator" }),
  typed("紧凑命令消息", { isSmallSys: true }),
  // 缺少手打正面标记（extra.isSmallSys === false）：不计
  { name: "你", is_user: true, is_system: false, send_date: ts, mes: "没有标记的词", extra: {} },
  // 数据库扩展（shujuku）的剧情推进改写用户楼层正文后留下的标记：不计
  typed("记忆召回数据库改写文本", { isSmallSys: false, _plot_processed: true }),
  typed("数据库召回写进输入框的文本", { isSmallSys: false, qrf_plot: "剧情推进结果", _qrf_plot_round_id: "round-1" }),
  typed("循环规划自动生成的输入", { isSmallSys: false, _qrf_from_planning: true }),
  // 记忆插件（yuzuki-Memory）注入消息被误存成 user 楼层：不计
  typed("记忆插件注入的内容", { isSmallSys: false, isGaigaiPrompt: true }),
  // 又一条手打消息
  typed("今天好开心 😊"),
  { name: "角色", is_user: false, is_system: false, send_date: ts, mes: "角色说的话继续继续", extra: {} }
];
agg.addChat({ key: "a", name: "测试角色", fileName: "测试角色 - 2026-05-01@10h00m00s000ms", messages });
const r = agg.finish();
const names = r.words.map((w) => w.word);
console.log("words:", JSON.stringify(r.words));
console.log("emojis:", JSON.stringify(r.emojis));
console.log("userMessages:", r.totals.userMessages, "userChars:", r.totals.userChars, "longestUser:", r.longestUser && r.longestUser.text);
let failed = 0;
const check = (ok, msg) => { if (!ok) { console.error("FAIL " + msg); failed++; } else console.log("PASS " + msg); };
const bad = ["注入", "系统", "的语", "旁白", "内容", "紧凑", "命令", "角色", "说话", "没有", "标记", "记忆", "召回", "数据库", "改写", "文本", "循环", "规划", "自动", "生成", "输入", "插件"].filter((w) => names.some((x) => x.includes(w)));
check(bad.length === 0, "无注入/改写/角色词泄漏" + (bad.length ? "：" + bad.join(",") : ""));
check(names.includes("继续"), "手打消息的「继续」被计入");
check(r.totals.userMessages === 2, "手打消息条数 = 2，实际 " + r.totals.userMessages);
check(r.totals.userChars === 10, "手打消息总字数 = 10，实际 " + r.totals.userChars);
check(r.longestUser && r.longestUser.text === "今天好开心 😊", "最长手打消息只来自手打消息");
check(r.emojis.length === 1 && r.emojis[0].emoji === "😊" && r.emojis[0].count === 1, "表情统计只来自手打消息");
if (failed) { console.error("word filter tests FAILED: " + failed); process.exit(1); }
console.log("word filter tests passed");
