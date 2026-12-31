// 开发用：聚合层模拟数据测试（node dev/test.mjs）
import { Aggregator, parseChatName } from "../src/aggregate.js";
import { parseDate, fmtInt, fmtCompact, fmtDuration, fmtHours, dayKey, weekdayIndex } from "../src/util.js";
import { heatmapHtml, hourBarsHtml, weekdayBarsHtml, monthBarsHtml, galaxySvg, wordCloudHtml, ringHtml } from "../src/charts.js";

function rnd(seed) { let s = seed; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }
const R = rnd(42);
const MODELS = ["claude-sonnet-4", "gpt-4o", "deepseek-v3", "gemini-2.5-pro"];
const APIS = ["openai", "claude", "deepseek", "makersuite"];
const TEXTS = [
  "今天也要好好活着，一起去看海吧。",
  "我轻轻推开门，月光洒在地板上。",
  "你笑了笑，说道：这是属于我们的世界线。",
  "风从窗户吹进来，带着夏天的味道。",
  "「不要走。」她低声说。",
  "我们坐在屋顶上，看了一整晚的星星。",
  "好呀，那我们明天见。😊✨",
  "心跳漏了一拍，脸颊有点发烫。",
];
const EMOJI_TEXTS = ["今天好开心 😊😊", "晚安啦 🌙", "爱你 ❤️❤️", "哈哈哈 😂"];

const agg = new Aggregator(2026);
const chars = [
  { key: "a.png", name: "黄油大世界", tags: ["治愈", "日常"], fav: true },
  { key: "b.png", name: "星海旅人", tags: ["科幻"], fav: false },
  { key: "c.png", name: "雾都侦探", tags: ["悬疑", "日常"], fav: false }
];

for (let ci = 0; ci < chars.length; ci++) {
  const c = chars[ci];
  const sessions = ci === 0 ? 3 : 1;
  for (let s = 0; s < sessions; s++) {
    const messages = [];
    const n = ci === 0 ? 220 : 90;
    const base = new Date(2026, ci * 3, 1).getTime();
    for (let i = 0; i < n; i++) {
      const ts = base + i * 3600 * 1000 * 0.9 + Math.floor(R() * 5400000);
      const d = new Date(ts);
      if (d.getFullYear() !== 2026) continue;
      const isUser = i % 2 === 0;
      const model = MODELS[Math.floor(R() * MODELS.length)];
      const text = (R() < 0.08 ? EMOJI_TEXTS[Math.floor(R() * EMOJI_TEXTS.length)] : TEXTS[Math.floor(R() * TEXTS.length)]) + (isUser ? "" : "　（继续）");
      const msg = {
        name: isUser ? "你" : c.name,
        is_user: isUser,
        is_system: false,
        mes: text,
        send_date: new Date(ts).toISOString(),
        swipe_id: 0,
        swipes: [],
        extra: isUser ? { isSmallSys: false } : {}
      };
      if (!isUser) {
        const k = Math.floor(R() * 6);
        msg.swipes = [text, text + "（重选1）", text + "（重选2）"];
        msg.swipe_id = k;
        msg.gen_started = new Date(ts - 2000).toISOString();
        msg.gen_finished = new Date(ts + Math.floor(R() * 9000) + 1500).toISOString();
        msg.extra = {
          token_count: 80 + Math.floor(R() * 400),
          model,
          api: APIS[Math.floor(R() * APIS.length)],
          reasoning: R() < 0.3 ? "让我想想这个场景应该怎么写……".repeat(1 + Math.floor(R() * 3)) : undefined,
          time_to_first_token: 200 + Math.floor(R() * 1500),
          prompt_cache: { input_tokens: 2000, cached_tokens: 1500 }
        };
      }
      messages.push(msg);
    }
    agg.addChat({ key: c.key, name: c.name, avatar: c.key, fileName: c.name + " - 2026-03-01@10h15m22s123ms", messages, tags: c.tags, fav: c.fav });
  }
}

agg.addGroupChat({ id: "g1", name: "屋顶茶话会", members: ["黄油大世界", "星海旅人", "雾都侦探"], messages: Array.from({ length: 40 }, (_, i) => ({
  name: i % 3 === 0 ? "你" : ["黄油大世界", "星海旅人", "雾都侦探"][i % 3],
  is_user: i % 3 === 0,
  is_system: false,
  mes: TEXTS[i % TEXTS.length],
  send_date: new Date(2026, 5, 1 + (i % 20), 10, 0, 0).toISOString(),
  swipes: [],
  extra: i % 3 === 0 ? { isSmallSys: false } : {}
})) });

const report = agg.finish();
const t = report.totals;
console.log("== totals ==");
console.log({ messages: t.messages, user: t.userMessages, char: t.charMessages, sessions: t.sessions, characters: t.characters, groups: t.groups, swipes: t.swipes, tokens: t.tokens, durationMs: Math.round(t.durationMs), reasoningChars: t.reasoningChars, ttft: t.ttftCount });
console.log("== identity ==", report.identity);
console.log("== badges ==", report.badges.map((b) => b.name).join(" / "));
console.log("== top words ==", report.words.slice(0, 10).map((w) => w.word + ":" + w.count).join(" "));
console.log("== emojis ==", report.emojis.slice(0, 5).map((e) => e.emoji + ":" + e.count).join(" "));
console.log("== models ==", report.models.map((m) => m.name + ":" + m.messages).join(" "));
console.log("== apis ==", report.apis.map((m) => m.name + ":" + m.messages).join(" "));
console.log("== peakHour ==", report.peakHour, "peakWeekday", report.peakWeekday, "activeDays", report.activeDays, "maxStreak", report.maxStreak);
console.log("== coverage ==", report.coverage);
console.log("== sessions top ==", report.sessions.slice(0, 3).map((s) => s.charName + ":" + s.messages + " @ " + s.parsedName));
console.log("== charts ==", heatmapHtml(report).length, hourBarsHtml(report.byHour).length, weekdayBarsHtml(report.byWeekday, ["周一","周二","周三","周四","周五","周六","周日"]).length, monthBarsHtml(report.byMonth).length, galaxySvg(report.characters).length, wordCloudHtml(report.words).length, ringHtml(report.cacheRate).length);
console.log("== fmt ==", fmtInt(1234567), fmtCompact(45678), fmtDuration(192000), fmtHours(7200000));
console.log("== parseDate ==", new Date(parseDate("2026-12-19@15h45m37s539ms")).toISOString(), "|", new Date(parseDate(1766000000)).toISOString(), "|", parseDate("2026-12-19T15:45:37.539Z") !== null);
console.log("== parseChatName ==", parseChatName("黄油大世界 - 2026-12-19@15h45m37s539ms.jsonl"));
