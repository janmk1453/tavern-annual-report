// 开发用：构造一份 2026 年的模拟报告（浏览器/Node 通用）
import { Aggregator } from "../src/aggregate.js";

function rnd(seed) { let s = seed; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }
const MODELS = ["claude-sonnet-4", "gpt-4o", "deepseek-v3", "gemini-2.5-pro"];
const APIS = ["openai", "claude", "deepseek", "makersuite"];
const TEXTS = [
  "今天也要好好活着，一起去看海吧。",
  "我轻轻推开门，月光洒在地板上。",
  "你笑了笑，说道：这是属于我们的世界线。",
  "风从窗户吹进来，带着夏天的味道。",
  "我们坐在屋顶上，看了一整晚的星星。",
  "好呀，那我们明天见。",
  "心跳漏了一拍，脸颊有点发烫。",
  "雨后的街道很安静，只有路灯还亮着。"
];
const EMOJI_TEXTS = ["今天好开心 😊😊", "晚安啦 🌙", "爱你 ❤️❤️", "哈哈哈 😂"];

export function buildMockReport(year = 2026) {
  const R = rnd(42);
  const agg = new Aggregator(year);
  const chars = [
    { key: "a.png", name: "黄油大世界", tags: ["治愈", "日常"], fav: true },
    { key: "b.png", name: "星海旅人", tags: ["科幻"], fav: false },
    { key: "c.png", name: "雾都侦探", tags: ["悬疑", "日常"], fav: false },
    { key: "d.png", name: "夏天与蝉鸣", tags: ["治愈"], fav: false }
  ];
  for (let ci = 0; ci < chars.length; ci++) {
    const c = chars[ci];
    const sessions = ci === 0 ? 3 : 1;
    for (let s = 0; s < sessions; s++) {
      const messages = [];
      const n = ci === 0 ? 200 : 90;
      const base = new Date(year, ci * 3, 1).getTime();
      for (let i = 0; i < n; i++) {
        const ts = base + i * 3600 * 1000 * 0.9 + Math.floor(R() * 5400000);
        const d = new Date(ts);
        if (d.getFullYear() !== year) continue;
        const isUser = i % 2 === 0;
        const text = (R() < 0.08 ? EMOJI_TEXTS[Math.floor(R() * EMOJI_TEXTS.length)] : TEXTS[Math.floor(R() * TEXTS.length)]) + (isUser ? "" : "　（继续）");
        const msg = { name: isUser ? "你" : c.name, is_user: isUser, is_system: false, mes: text, send_date: new Date(ts).toISOString(), swipe_id: 0, swipes: [], extra: {} };
        if (!isUser) {
          msg.swipes = [text, text + "（重选1）", text + "（重选2）"];
          msg.swipe_id = Math.floor(R() * 3);
          msg.gen_started = new Date(ts - 2000).toISOString();
          msg.gen_finished = new Date(ts + Math.floor(R() * 9000) + 1500).toISOString();
          msg.extra = { token_count: 80 + Math.floor(R() * 400), model: MODELS[Math.floor(R() * MODELS.length)], api: APIS[Math.floor(R() * APIS.length)], time_to_first_token: 200 + Math.floor(R() * 1500), prompt_cache: { input_tokens: 2000, cached_tokens: 1500 } };
          if (R() < 0.3) msg.extra.reasoning = "让我想想这个场景应该怎么写……".repeat(1 + Math.floor(R() * 3));
        }
        messages.push(msg);
      }
      agg.addChat({ key: c.key, name: c.name, avatar: c.key, fileName: c.name + " - 2026-03-01@10h15m22s123ms", messages, tags: c.tags, fav: c.fav });
    }
  }
  agg.addGroupChat({ id: "g1", name: "屋顶茶话会", members: ["黄油大世界", "星海旅人", "雾都侦探"], messages: Array.from({ length: 40 }, (_, i) => ({
    name: i % 3 === 0 ? "你" : ["黄油大世界", "星海旅人", "雾都侦探"][i % 3],
    is_user: i % 3 === 0, mes: TEXTS[i % TEXTS.length], send_date: new Date(year, 5, 1 + (i % 20), 10, 0, 0).toISOString(), swipes: [], extra: {}
  })) });
  const report = agg.finish();
  report.scanned = { characters: chars.length, groups: 1, chatFilesRead: 6, chatFilesSkipped: 0 };
  report.fingerprint = "mock";
  return report;
}
