import { Aggregator } from "../src/aggregate.js";
const agg = new Aggregator(2026);
const ts = new Date(2026, 5, 1, 12, 0, 0).toISOString();
const messages = [
  { name: "你", is_user: true, is_system: false, send_date: ts, mes: "继续继续继续", extra: { isSmallSys: false } },
  { name: "User", is_user: true, is_system: true, send_date: ts, mes: "注入系统的词语", extra: { isSmallSys: false } },
  { name: "你", is_user: true, is_system: false, send_date: ts, mes: "旁白注入内容", extra: { type: "narrator" } },
  { name: "你", is_user: true, is_system: false, send_date: ts, mes: "紧凑命令消息", extra: { isSmallSys: true } },
  { name: "你", is_user: true, is_system: false, send_date: ts, mes: "今天好开心 😊", extra: {} },
  { name: "角色", is_user: false, is_system: false, send_date: ts, mes: "角色说的话继续继续", extra: {} }
];
agg.addChat({ key: "a", name: "测试角色", fileName: "测试角色 - 2026-05-01@10h00m00s000ms", messages });
const r = agg.finish();
console.log("words:", JSON.stringify(r.words));
console.log("emojis:", JSON.stringify(r.emojis));
console.log("userMessages:", r.totals.userMessages, "userChars:", r.totals.userChars, "longestUser:", r.longestUser && r.longestUser.text);
const names = r.words.map((w) => w.word);
const bad = ["注入", "系统", "的语", "旁白", "内容", "紧凑", "命令", "角色", "说话"].filter((w) => names.some((x) => x.includes(w)));
console.log(bad.length ? "FAIL leaked: " + bad.join(",") : "PASS no injected/character words");
console.log(names.includes("继续") ? "PASS typed 继续 counted" : "FAIL 继续 missing");