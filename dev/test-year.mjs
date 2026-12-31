// 开发用：跨年边界与 2027 年打开 2026 年报的回归测试（node dev/test-year.mjs）
import { Aggregator } from "../src/aggregate.js";
import { cacheIsFresh } from "../src/report.js";
import { dayKey, parseDate } from "../src/util.js";

let failed = 0;
function eq(name, actual, expected) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) { console.error("FAIL " + name + ": got " + a + ", expected " + e); failed++; }
  else console.log("ok   " + name);
}
function msg(date, kind, extra = {}) {
  return {
    name: kind === "user" ? "你" : "角色A",
    is_user: kind === "user",
    is_system: false,
    mes: "消息" + date.getFullYear(),
    send_date: date.toISOString(),
    swipes: kind === "bot" ? ["a", "b", "c"] : [],
    swipe_id: 0,
    extra: kind === "bot" ? Object.assign({ model: "model-" + date.getFullYear(), api: "custom", token_count: 100, prompt_cache: { input_tokens: 50, cached_tokens: 25 } }, extra) : Object.assign({ isSmallSys: false }, extra)
  };
}
const at = (y, m, d, h = 0, mi = 0, s = 0, ms = 0) => new Date(y, m - 1, d, h, mi, s, ms);

// 时间格式：带时区的 ISO 按真实 UTC 偏移解析，不带时区的旧格式/美式格式按本地时间解析。
eq("ISO Z 按 UTC 解析", parseDate("2026-01-01T00:00:00.000Z"), Date.UTC(2026, 0, 1));
eq("ISO +08:00 按偏移解析", parseDate("2026-01-01T00:00:00+08:00"), Date.UTC(2025, 11, 31, 16, 0, 0));
eq("本地 ISO 边界往返", parseDate(at(2026, 1, 1).toISOString()), at(2026, 1, 1).getTime());
eq("本地无时区 ISO", parseDate("2026-01-01T08:30:05.500"), at(2026, 1, 1, 8, 30, 5, 500).getTime());
eq("ST 旧版美式本地时间", parseDate("03/19/2026 13:55:28"), at(2026, 3, 19, 13, 55, 28).getTime());
eq("默认会话名里的时间", parseDate("2026-12-19@15h45m37s539ms"), at(2026, 12, 19, 15, 45, 37, 539).getTime());

// 2026 年内的上下边界各保留 1ms，2025/2027 的消息必须排除。
const agg = new Aggregator(2026);
agg.addChat({
  key: "a", name: "角色A", avatar: "a", fileName: "角色A - 2026-01-01@00h00m00s000ms.jsonl",
  messages: [
    msg(at(2025, 12, 31, 23, 59, 59, 999), "user"),
    msg(at(2026, 1, 1, 0, 0, 0, 0), "bot"),
    msg(at(2026, 12, 31, 23, 59, 59, 999), "user"),
    msg(at(2027, 1, 1, 0, 0, 0, 0), "bot", { token_count: 999, model: "model-2027" })
  ]
});
agg.addChat({ key: "b", name: "只有2027", avatar: "b", fileName: "只有2027 - 2027-01-01@00h00m00s000ms.jsonl", messages: [msg(at(2027, 2, 1), "bot")] });
agg.addGroupChat({
  id: "g", name: "跨年群", members: ["角色A", "角色B"],
  messages: [
    msg(at(2025, 12, 31, 23, 59, 59, 999), "user"),
    msg(at(2026, 6, 1, 12, 0, 0), "user"),
    msg(at(2027, 1, 1, 0, 0, 0, 0), "bot")
  ]
});

// 模拟在 2027 年中才打开/生成报告：当前时间只影响 generatedAt，不得改变 2026 统计。
const realNow = Date.now;
const openAt2027 = at(2027, 6, 1, 12, 0, 0).getTime();
Date.now = () => openAt2027;
let report;
try { report = agg.finish(); } finally { Date.now = realNow; }
const t = report.totals;
eq("2027 年打开时报告年份仍为 2026", report.year, 2026);
eq("只统计 2026 年消息", t.messages, 3);
eq("用户消息", t.userMessages, 2);
eq("角色消息", t.charMessages, 1);
eq("活跃角色卡数", t.characters, 1);
eq("只包含 2026 年有消息的会话", t.sessions, 1);
eq("只包含 2026 年有消息的群聊", t.groups, 1);
eq("群消息总数", t.messages - 2, 1);
eq("重roll 次数", t.swipes, 2);
eq("token 总数", t.tokens, 100);
eq("缓存命中输入 token", t.promptTokens, 50);
eq("缓存 token", t.cachedTokens, 25);
eq("活跃天数（1/1、6/1、12/31 三天）", report.activeDays, 3);
eq("模型只含 2026 年的", report.models.map((m) => m.name), ["model-2026"]);
eq("来源只含 2026 年的", report.apis.map((a) => a.name), ["custom"]);
eq("byDay 只落在 2026 年", Object.keys(report.byDay).every((k) => k.startsWith("2026-")), true);
eq("byDay 首尾日期", [Object.keys(report.byDay)[0], Object.keys(report.byDay)[Object.keys(report.byDay).length - 1]], [dayKey(at(2026, 1, 1).getTime()), dayKey(at(2026, 12, 31).getTime())]);
eq("byMonth 为 12 个月且只有 1/6/12 月有数据", [report.byMonth.length, report.byMonth[0], report.byMonth[5], report.byMonth[11]], [12, 1, 1, 1]);
eq("生成时间使用运行时的当前时间", report.generatedAt, openAt2027);

// 与 2026 年内打开（同一份消息、不同 Date.now）的统计结果完全一致。
const agg2 = new Aggregator(2026);
agg2.addChat({ key: "a", name: "角色A", avatar: "a", fileName: "x.jsonl", messages: [msg(at(2026, 1, 1), "bot"), msg(at(2026, 12, 31, 23, 59, 59, 999), "user")] });
agg2.addGroupChat({ id: "g", name: "跨年群", members: ["角色A", "角色B"], messages: [msg(at(2026, 6, 1, 12), "user")] });
Date.now = () => at(2026, 12, 31, 23, 30, 0).getTime();
let report2026;
try { report2026 = agg2.finish(); } finally { Date.now = realNow; }
eq("2026 年打开与 2027 年打开的消息/字数/token 统计一致", [report2026.totals.messages, report2026.totals.userChars + report2026.totals.charChars, report2026.totals.tokens, report2026.activeDays], [t.messages, t.userChars + t.charChars, t.tokens, report.activeDays]);

// 缓存：旧年缓存跨入 2027 后失效；2027 年生成的缓存仍可复用；12 小时 TTL 继续生效。
const cache = (atMs, version = 10) => ({ version, at: atMs, report: { totals: { messages: 3 } } });
eq("2026 年内 2 小时前的缓存可用", cacheIsFresh(cache(at(2026, 12, 31, 10).getTime()), at(2026, 12, 31, 12).getTime()), true);
eq("跨入 2027 时 2026 年生成的缓存失效", cacheIsFresh(cache(at(2026, 12, 31, 23, 30).getTime()), at(2027, 1, 1, 1, 0).getTime()), false);
eq("2027 年重新生成的缓存可复用", cacheIsFresh(cache(at(2027, 1, 1, 8, 30).getTime()), at(2027, 1, 1, 9, 0).getTime()), true);
eq("2027 年生成的缓存超过 12 小时仍失效", cacheIsFresh(cache(at(2027, 1, 1, 8).getTime()), at(2027, 1, 1, 21).getTime()), false);
eq("旧版本缓存不可用", cacheIsFresh(cache(at(2027, 1, 1, 8).getTime(), 9), at(2027, 1, 1, 8, 30).getTime()), false);

if (failed) { console.error("year tests FAILED: " + failed); process.exit(1); }
console.log("year boundary tests passed");
