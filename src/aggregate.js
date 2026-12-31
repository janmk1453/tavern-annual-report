// 2026 年度报告 - 数据聚合（按消息重算，不依赖酒馆自带 stats）

import { parseDate, dayKey, weekdayIndex, stripHtml, countChars, snippet, middleSnippet, num } from "./util.js";
import { listCharacters, listGroups, listCharacterChats, getChat, getGroupChat } from "./collect.js";

const STOP_CN = new Set([
  "的是", "了自", "我们", "你们", "他们", "她们", "这个", "那个", "什么", "怎么", "一个", "可以", "没有", "因为", "所以", "但是", "如果",
  "已经", "还是", "就是", "然后", "现在", "知道", "觉得", "不是", "只是", "这样", "那样", "时候", "出来", "一下", "起来", "的话", "这些",
  "那些", "这里", "那里", "其实", "应该", "可能", "好像", "或者", "而且", "不过", "还有", "虽然", "那么", "于是", "接着", "突然", "可是",
  "似乎", "仿佛", "一样", "一直", "开始", "自己", "对方", "他们", "她们", "是否", "能否", "也许", "大概", "大约", "一定", "必须",
  "只是", "然而", "并且", "以及", "以外", "以上", "以下", "之中", "之间", "其中", "其他", "另外", "本来", "原来", "果然", "居然", "竟然",
  "甚至", "何况", "况且", "比如", "例如", "总之", "反正", "难道", "何必", "一点点", "看着", "说道", "但他", "但它", "只是", "只是", "只能",
  "一声", "一些", "一片", "一次", "一种", "一边", "一面", "一起", "一直", "一定", "一点", "两个", "三个人", "我们", "我的", "你的", "他的",
  "她的", "它的", "我是", "你是", "他是", "她是", "它不", "不可", "不能", "不会", "不要", "不用", "不要", "为了", "自从", "由于", "关于",
  "对于", "至于", "按照", "根据", "通过", "经过", "随着", "趁着", "沿着", "朝着", "向着", "对着", "直到", "等到", "自从", "以往", "以后",
  "以前", "之后", "之前", "里面", "外面", "上面", "下面", "前面", "后面", "左右", "旁边", "中间", "旁边", "东西", "事情", "问题", "地方"
]);

const STOP_EN = new Set(["the", "and", "you", "that", "this", "with", "have", "for", "not", "but", "are", "was", "were", "his", "her", "him", "she", "they", "them", "from", "your", "what", "will", "would", "could", "should", "about", "there", "their", "then", "than", "when", "which", "been", "being", "into", "just", "like", "can", "cant", "wont", "did", "does", "how", "who", "why", "all", "any", "one", "two", "out", "too", "very", "much", "more", "most", "some", "such", "only", "also", "even", "still", "well", "now", "new", "get", "got", "let", "may", "might", "must", "shall", "yes", "yeah", "okay", "oh", "ah", "um", "hmm"]);

const STOP_CHAR = new Set("的了是我你他她它在和就不有这那也都吗呢吧啊很把被让给还又再着过要会能可么呀哦嗯之其与及以为所等去来说想看时上下里中个们到得地着");

// ——「手打用户消息」判定 ——
// SillyTavern 的输入框发送路径 sendMessageAsUser（public/script.js）是唯一会给 user 消息
// 写 extra.isSmallSys=false 的地方，这是手打消息的正面依据；旧逻辑只排除了 is_system /
// extra.type / isSmallSys=true，挡不住插件直接构造同形消息或改写用户楼层正文。
// 数据库扩展（shujuku）的剧情推进会把用户消息变成含召回内容的「最终指令」：
//   · 已有用户楼层：改写 mes 并打 _plot_processed=true（init.ts: userFloor.message.mes = result.finalMessage）；
//   · 输入框待发：把最终指令写进输入框由酒馆建楼，再给该用户消息挂上 qrf_plot / _qrf_plot_round_id；
//   · 循环模式：自建用户楼层并打 _qrf_from_planning=true。
// 记忆类扩展（yuzuki-Memory）的注入消息带 isGaigai* / isYuzuki* / yzm* 等标记。
// 这些字段随聊天存档落盘，命中任一个都不能把该消息算作用户手打内容。
const PLUGIN_MESSAGE_KEY_RE = /^(?:_?qrf_|TavernDB_ACU_|yzm|_yzm|isGaigai|isYuzuki|gaigai)/i;
const PLUGIN_MESSAGE_EXACT_KEYS = new Set([
  "_plot_processed", "character_profile", "isPhoneMessage", "isMusicMessage", "isVirtualPhoneApiCall"
]);

function hasPluginMarker(obj) {
  if (!obj || typeof obj !== "object") return false;
  for (const key of Object.keys(obj)) {
    if (!PLUGIN_MESSAGE_EXACT_KEYS.has(key) && !PLUGIN_MESSAGE_KEY_RE.test(key)) continue;
    const v = obj[key];
    if (v !== undefined && v !== null && v !== false && v !== "") return true;
  }
  return false;
}

export function isTypedUserMessage(m, extra) {
  if (!m || m.is_user !== true || m.is_system === true) return false;
  const ex = (extra && typeof extra === "object") ? extra : (m.extra && typeof m.extra === "object" ? m.extra : null);
  if (!ex || ex.isSmallSys !== false) return false; // 输入框手动发送的正面依据
  if (ex.type) return false; // 旁白/评论等 user 侧系统消息
  return !hasPluginMarker(m) && !hasPluginMarker(ex);
}

export function parseChatName(fileName) {
  const raw = String(fileName || "").replace(/\.jsonl$/i, "");
  const m = raw.match(/^(.*?)\s*-\s*(\d{4}-\d{1,2}-\d{1,2})@(\d{1,2})h(\d{1,2})m(\d{1,2})s(?:\d+ms)?$/);
  if (!m) return { raw, charName: "", createdAt: null };
  const parts = m[2].split("-");
  const ts = new Date(+parts[0], +parts[1] - 1, +parts[2], +m[3], +m[4], +m[5]).getTime();
  return { raw, charName: m[1].trim(), createdAt: ts };
}

// 酒馆的 extra.api 是「API 类型 / chat completion source」，不是具体服务商。
const API_LABELS = {
  openai: "OpenAI",
  claude: "Claude",
  openrouter: "OpenRouter",
  deepseek: "DeepSeek",
  makersuite: "Google AI Studio",
  vertexai: "Google Vertex AI",
  gemini: "Google Gemini",
  custom: "自定义接口",
  ollama: "Ollama",
  textgenerationwebui: "文本生成 WebUI",
  kobold: "KoboldAI",
  koboldhorde: "KoboldAI Horde",
  novel: "NovelAI",
  windowai: "WindowAI"
};

const MODEL_ROUTE_SEGMENTS = new Set(["pro", "free", "beta", "alpha", "plus", "team", "fast", "turbo", "thinking", "reasoning", "openrouter", "router", "gateway", "proxy", "relay", "compatible", "auto", "default", "standard", "premium", "lite"]);
const MODEL_VENDORS = new Set(["deepseek-ai", "deepseek", "qwen", "google", "openai", "anthropic", "meta-llama", "mistralai", "mistral", "moonshotai", "moonshot-ai", "moonshot", "minimax", "minimaxai", "z-ai", "x-ai", "xai", "baidu", "tencent", "alibaba", "nvidia", "cohere", "microsoft", "ai21labs", "ai21", "tiiuae", "inclusionai", "thudm", "01-ai", "internlm", "liquid", "allenai", "arcee-ai", "amd", "ibm-granite", "ibm", "unsloth", "nousresearch", "teknium", "cognitivecomputations", "gryphe", "sao10k", "undi95", "thebloke", "bartowski", "lmstudio-community", "modelstore", "openchat", "togethercomputer", "perplexity-ai", "perplexity", "stepfun", "bytedance-seed", "bytedance", "hunyuan"]);

function stripModelRoute(s) {
  const parts = s.split("/").filter(Boolean);
  while (parts.length > 1) {
    const head = parts[0].toLowerCase();
    const restLow = parts.slice(1).join("/").toLowerCase();
    const tokens = head.split(/[^a-z0-9]+/).filter((x) => x.length >= 3);
    const named = tokens.some((tok) => restLow.includes(tok));
    if (MODEL_ROUTE_SEGMENTS.has(head) || MODEL_VENDORS.has(head) || named) { parts.shift(); continue; }
    break;
  }
  return parts.join("/");
}

// 合并同一模型在不同网关下的写法：[OR]minimax-m3、deepseek-ai/DeepSeek-V4-Flash、
// deepseek/deepseek-v4-flash?provider=xxx/低温 等，都归到同一个模型名。
export function cleanModelName(raw) {
  let s = String(raw == null ? "" : raw).trim();
  if (!s) return { key: "", label: "" };
  s = s.replace(/^(?:\[[^\]]{1,24}\]\s*)+/, "").replace(/[?#].*$/, "").trim();
  s = stripModelRoute(s).replace(/\s+/g, " ").trim();
  if (!s) return { key: "", label: "" };
  return { key: s.toLowerCase(), label: s };
}

export function apiLabel(raw) {
  const k = String(raw == null ? "" : raw).trim();
  if (!k) return "";
  return API_LABELS[k.toLowerCase()] || k;
}

export class Aggregator {
  constructor(year) {
    this.year = year;
    this.yearStart = new Date(year, 0, 1).getTime();
    this.yearEnd = new Date(year + 1, 0, 1).getTime();
    this.totals = {
      messages: 0, userMessages: 0, charMessages: 0, systemMessages: 0, aiMessages: 0,
      userChars: 0, charChars: 0,
      durationMs: 0, durationCount: 0, durationChars: 0,
      tokens: 0, tokenMessages: 0,
      promptTokens: 0, cachedTokens: 0, cacheMessages: 0,
      reasoningChars: 0, reasoningCount: 0,
      swipes: 0, swipeMessages: 0,
      ttftMs: 0, ttftCount: 0,
      modelMessages: 0, apiMessages: 0,
      sessions: 0, characters: 0, groups: 0, groupMembers: 0,
      totalMessagesInFiles: 0
    };
    this.byDay = new Map();
    this.byHour = new Array(24).fill(0);
    this.byWeekday = new Array(7).fill(0);
    this.byMonth = new Array(12).fill(0);
    this.chars = new Map();
    this.models = new Map();
    this.apis = new Map();
    this.modelTimeline = [];
    this.sessions = [];
    this.groups = [];
    this.words = new Map();
    this.emojis = new Map();
    this.tags = new Map();
    this.milestones = [];
    this.firstTs = Infinity;
    this.lastTs = -Infinity;
    this._count = 0;
    this._lastModelPushed = "";
    this._firstMessage = null;
    this._lastMessage = null;
    this._longest = null;
    this._longestUser = null;
    this._longestChar = null;
    this._firstUser = null;
    this._lastUser = null;
    this._topSwipe = null;
    this._fastest = null;
    this._slowest = null;
    this._biggestDayJump = null;
  }

  addCharacterMeta(info) {
    if (!info) return;
    if (Array.isArray(info.tags)) {
      for (const tag of info.tags) {
        const k = String(tag || "").trim();
        if (k) this.tags.set(k, (this.tags.get(k) || 0) + 1);
      }
    }
  }

  addChat(info) {
    const messages = Array.isArray(info.messages) ? info.messages : [];
    if (!messages.length) return;
    let hasYear = false;
    for (const m of messages) {
      const ts = parseDate(m && m.send_date);
      if (ts != null && ts >= this.yearStart && ts < this.yearEnd) { hasYear = true; break; }
    }
    if (!hasYear) return;
    const key = info.key || info.avatar || info.name;
    let owner = this.chars.get(key);
    if (!owner) {
      owner = { key: key, name: info.name || key, avatar: info.avatar || "", messages: 0, userMessages: 0, charMessages: 0, chars: 0, durationMs: 0, tokens: 0, reasoningChars: 0, swipes: 0, days: new Set(), firstTs: Infinity, lastTs: -Infinity, sessions: 0, models: new Map(), tags: Array.isArray(info.tags) ? info.tags : [], fav: !!info.fav, createdAt: info.createdAt || null };
      this.chars.set(key, owner);
      this.addCharacterMeta(info);
    }
    let sm = 0;
    let sc = 0;
    let sf = Infinity;
    let sl = -Infinity;
    for (const m of messages) {
      const r = this._tally(m, owner);
      if (!r) continue;
      sm++;
      sc += r.chars;
      if (r.ts < sf) sf = r.ts;
      if (r.ts > sl) sl = r.ts;
    }
    if (sm > 0) {
      owner.sessions++;
      this.totals.sessions++;
      const parsed = parseChatName(info.fileName);
      this.sessions.push({ charKey: key, charName: owner.name, fileName: info.fileName || "", messages: sm, chars: sc, firstTs: sf, lastTs: sl, parsedName: parsed.raw, parsedChar: parsed.charName, parsedCreatedAt: parsed.createdAt });
    }
  }

  addGroupChat(info) {
    const messages = Array.isArray(info.messages) ? info.messages : [];
    if (!messages.length) return;
    let gm = 0;
    let gc = 0;
    let gf = Infinity;
    let gl = -Infinity;
    const speakers = new Map();
    for (const m of messages) {
      const r = this._tally(m, null);
      if (!r) continue;
      gm++;
      gc += r.chars;
      if (r.ts < gf) gf = r.ts;
      if (r.ts > gl) gl = r.ts;
      const who = r.isUser ? "你" : (m.name ? String(m.name) : "未知角色");
      speakers.set(who, (speakers.get(who) || 0) + 1);
    }
    if (gm > 0) {
      const members = Array.isArray(info.members) ? info.members : [];
      this.totals.groupMembers += members.length;
      this.groups.push({
        id: info.id || info.name,
        name: info.name || "群聊",
        members: members.length,
        membersList: members.map((x) => String(x)),
        messages: gm,
        chars: gc,
        firstTs: gf,
        lastTs: gl,
        speakers: Array.from(speakers.entries()).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
      });
      this.totals.groups++;
    }
  }

  _tally(m, owner) {
    if (!m || typeof m !== "object") return null;
    const ts = parseDate(m.send_date);
    if (ts == null || ts < this.yearStart || ts >= this.yearEnd) return null;
    const t = this.totals;
    const isUser = !!m.is_user;
    const isSystem = !!m.is_system;
    const text = stripHtml(m.mes);
    const chars = countChars(text);
    const extra = (m.extra && typeof m.extra === "object") ? m.extra : {};
    // 只有「用户在输入框手打发出」的消息才参与用户侧的字数/词频/表情统计。
    const isTypedUser = isTypedUserMessage(m, extra);
    const swipes = Array.isArray(m.swipes) ? Math.max(0, m.swipes.length - 1) : 0;
    const day = dayKey(ts);
    const d = new Date(ts);

    t.messages++;
    if (!isUser) t.aiMessages++;
    if (isSystem) t.systemMessages++;
    else if (isUser) { if (isTypedUser) { t.userMessages++; t.userChars += chars; } }
    else { t.charMessages++; t.charChars += chars; }

    this.byDay.set(day, (this.byDay.get(day) || 0) + 1);
    this.byHour[d.getHours()]++;
    this.byWeekday[weekdayIndex(ts)]++;
    this.byMonth[d.getMonth()]++;

    if (ts < this.firstTs) {
      this.firstTs = ts;
      this._firstMessage = { ts, text: snippet(text, 60), isUser, name: owner ? owner.name : String(m.name || "") };
    }
    if (ts > this.lastTs) {
      this.lastTs = ts;
      this._lastMessage = { ts, text: snippet(text, 60), isUser, name: owner ? owner.name : String(m.name || "") };
    }

    if (swipes > 0) {
      t.swipes += swipes;
      t.swipeMessages++;
      if (owner) owner.swipes += swipes;
      if (!this._topSwipe || swipes > this._topSwipe.swipes) this._topSwipe = { swipes, ts, name: owner ? owner.name : String(m.name || ""), text: snippet(text, 40) };
    }

    let dur = 0;
    const gs = parseDate(m.gen_started);
    const gf = parseDate(m.gen_finished);
    if (gs != null && gf != null && gf > gs) {
      dur = gf - gs;
      t.durationMs += dur;
      t.durationCount++;
      t.durationChars += chars;
      const rec = { dur, ts, name: owner ? owner.name : String(m.name || "") };
      if (!this._fastest || dur < this._fastest.dur) this._fastest = rec;
      if (!this._slowest || dur > this._slowest.dur) this._slowest = rec;
    }

    const tc = num(extra.token_count);
    if (tc > 0) { t.tokens += tc; t.tokenMessages++; }

    const pc = extra.prompt_cache;
    if (pc && typeof pc === "object") {
      const inp = num(pc.input_tokens);
      const cached = num(pc.cached_tokens);
      if (inp > 0) { t.promptTokens += inp; t.cachedTokens += cached; t.cacheMessages++; }
    }

    const reasoning = typeof extra.reasoning === "string" ? extra.reasoning : "";
    let rchars = 0;
    if (reasoning) { rchars = countChars(reasoning); t.reasoningChars += rchars; t.reasoningCount++; }

    const ttft = num(extra.time_to_first_token);
    if (ttft > 0) { t.ttftMs += ttft; t.ttftCount++; }

    const rawModel = extra.model != null ? String(extra.model).trim() : "";
    const modelInfo = rawModel ? cleanModelName(rawModel) : { key: "", label: "" };
    const model = modelInfo.key;
    if (model) {
      t.modelMessages++;
      let mm = this.models.get(model);
      if (!mm) { mm = { key: model, name: modelInfo.label, variants: new Map(), messages: 0, chars: 0, durationMs: 0, tokens: 0, firstTs: ts, lastTs: ts }; this.models.set(model, mm); }
      mm.variants.set(rawModel, (mm.variants.get(rawModel) || 0) + 1);
      mm.messages++; mm.chars += chars; mm.tokens += tc > 0 ? tc : 0; mm.durationMs += dur;
      if (ts < mm.firstTs) mm.firstTs = ts;
      if (ts > mm.lastTs) mm.lastTs = ts;
      if (model !== this._lastModelPushed) {
        this._lastModelPushed = model;
        this.modelTimeline.push({ ts, model: modelInfo.label });
      }
    }

    const rawApi = extra.api != null ? String(extra.api).trim() : "";
    const apiKey = rawApi.toLowerCase();
    if (apiKey) {
      t.apiMessages++;
      let a = this.apis.get(apiKey);
      if (!a) { a = { name: rawApi, label: apiLabel(rawApi), messages: 0, chars: 0, firstTs: ts, lastTs: ts }; this.apis.set(apiKey, a); }
      a.messages++; a.chars += chars;
      if (ts < a.firstTs) a.firstTs = ts;
      if (ts > a.lastTs) a.lastTs = ts;
    }

    if (owner) {
      owner.messages++;
      owner.chars += chars;
      owner.days.add(day);
      if (isTypedUser) owner.userMessages++; else if (isUser) { /* 注入的用户侧消息不计入化身统计 */ } else if (!isSystem) owner.charMessages++;
      if (ts < owner.firstTs) owner.firstTs = ts;
      if (ts > owner.lastTs) owner.lastTs = ts;
      owner.durationMs += dur;
      owner.tokens += tc > 0 ? tc : 0;
      owner.reasoningChars += rchars;
      if (model) {
        const pm = owner.models.get(model);
        if (pm) pm.count++;
        else owner.models.set(model, { key: model, name: modelInfo.label, count: 1 });
      }
    }

    this._count++;
    if (this._count === 1 || this._count === 100 || this._count === 1000 || this._count === 10000) {
      this.milestones.push({ count: this._count, ts, text: snippet(text, 48), isUser, name: owner ? owner.name : String(m.name || "") });
    }

    if (!isSystem) {
      if (!this._longest || chars > this._longest.chars) this._longest = { chars, ts, text: snippet(text, 70), isUser, name: owner ? owner.name : "" };
      if (isTypedUser && (!this._longestUser || chars > this._longestUser.chars)) this._longestUser = { chars, ts, text: middleSnippet(text, 70), isUser, name: owner ? owner.name : "" };
      if (!isUser && (!this._longestChar || chars > this._longestChar.chars)) this._longestChar = { chars, ts, text: middleSnippet(text, 70), isUser, name: owner ? owner.name : "" };
    }

    if (isTypedUser) {
      if (!this._firstUser || ts < this._firstUser.ts) this._firstUser = { ts, text: snippet(text, 84), chars, name: owner ? owner.name : "" };
      if (!this._lastUser || ts >= this._lastUser.ts) this._lastUser = { ts, text: snippet(text, 84), chars, name: owner ? owner.name : "" };
      this._collectWords(text, true);
      this._collectEmoji(text);
    }
    return { ts, chars, dur, day, isUser, isSystem };
  }

  _collectWords(text, isUser) {
    if (!text) return;
    const sample = text.length > 400 ? text.slice(0, 400) : text;
    const cjkRuns = sample.match(/[\u4e00-\u9fff]+/g);
    if (cjkRuns) {
      for (const run of cjkRuns) {
        const arr = Array.from(run);
        for (let i = 0; i + 1 < arr.length; i++) {
          const a = arr[i];
          const b = arr[i + 1];
          if (STOP_CHAR.has(a) || STOP_CHAR.has(b)) continue;
          const bg = a + b;
          if (!isUser && STOP_CN.has(bg)) continue;
          this.words.set(bg, (this.words.get(bg) || 0) + 1);
        }
      }
    }
    const enWords = sample.match(/[A-Za-z][A-Za-z\-]{2,}/g);
    if (enWords) {
      for (const w of enWords) {
        const lw = w.toLowerCase();
        if (STOP_EN.has(lw)) continue;
        this.words.set(lw, (this.words.get(lw) || 0) + 1);
      }
    }
  }

  _collectEmoji(text) {
    if (!text) return;
    const re = /\p{Extended_Pictographic}/gu;
    let m;
    while ((m = re.exec(text)) !== null) {
      this.emojis.set(m[0], (this.emojis.get(m[0]) || 0) + 1);
    }
  }

  finish() {
    const t = this.totals;
    const dayKeys = Array.from(this.byDay.keys()).sort();
    const activeDays = dayKeys.length;

    let maxStreak = 0;
    let curStreak = 0;
    let streakStart = "";
    let bestStreakStart = "";
    let prevTs = null;
    for (const k of dayKeys) {
      const time = new Date(k + "T00:00:00").getTime();
      if (prevTs != null && Math.round((time - prevTs) / 86400000) === 1) curStreak++;
      else { curStreak = 1; streakStart = k; }
      if (curStreak > maxStreak) { maxStreak = curStreak; bestStreakStart = streakStart; }
      prevTs = time;
    }

    let topDay = null;
    for (const [k, v] of this.byDay) {
      if (!topDay || v > topDay.count) topDay = { day: k, count: v };
    }

    let peakHour = 0;
    for (let i = 1; i < 24; i++) if (this.byHour[i] > this.byHour[peakHour]) peakHour = i;

    let peakWeekday = 0;
    for (let i = 1; i < 7; i++) if (this.byWeekday[i] > this.byWeekday[peakWeekday]) peakWeekday = i;

    const nightMessages = this.byHour[0] + this.byHour[1] + this.byHour[2] + this.byHour[3] + this.byHour[4] + this.byHour[5];
    const peakMonth = (() => {
      let idx = 0;
      for (let i = 1; i < 12; i++) if (this.byMonth[i] > this.byMonth[idx]) idx = i;
      return idx;
    })();

    const chars = Array.from(this.chars.values()).map((c) => ({
      key: c.key,
      name: c.name,
      avatar: c.avatar,
      messages: c.messages,
      userMessages: c.userMessages,
      charMessages: c.charMessages,
      chars: c.chars,
      durationMs: c.durationMs,
      tokens: c.tokens,
      reasoningChars: c.reasoningChars,
      swipes: c.swipes,
      days: c.days.size,
      firstTs: c.firstTs,
      lastTs: c.lastTs,
      sessions: c.sessions,
      tags: c.tags,
      fav: c.fav,
      createdAt: c.createdAt,
      models: Array.from(c.models.values()).sort((a, b) => b.count - a.count),
      avgChars: c.messages ? Math.round(c.chars / c.messages) : 0
    })).sort((a, b) => b.messages - a.messages);

    const models = Array.from(this.models.values()).map((mm) => {
      let topRaw = "", topCount = -1;
      for (const [raw, n] of mm.variants) if (n > topCount) { topCount = n; topRaw = raw; }
      return { key: mm.key, name: cleanModelName(topRaw).label || mm.name, messages: mm.messages, chars: mm.chars, durationMs: mm.durationMs, tokens: mm.tokens, firstTs: mm.firstTs, lastTs: mm.lastTs, rawCount: mm.variants.size };
    }).sort((a, b) => b.messages - a.messages);
    const apis = Array.from(this.apis.values()).sort((a, b) => b.messages - a.messages);
    const sessions = this.sessions.slice().sort((a, b) => b.messages - a.messages);
    const groups = this.groups.slice().sort((a, b) => b.messages - a.messages);
    const allWords = Array.from(this.words.entries()).map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count);
    const words = (allWords.filter((w) => w.count >= 2).slice(0, 40));
    const wordList = words.length ? words : allWords.slice(0, 20);
    const emojis = Array.from(this.emojis.entries()).map(([emoji, count]) => ({ emoji, count })).sort((a, b) => b.count - a.count).slice(0, 16);
    const tags = Array.from(this.tags.entries()).map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count);

    t.characters = chars.length;

    const charTotal = t.userMessages + t.charMessages;
    const topChar = chars[0] || null;
    const topCharShare = charTotal && topChar ? topChar.messages / charTotal : 0;
    const avgUserChars = t.userMessages ? t.userChars / t.userMessages : 0;
    const avgCharChars = t.charMessages ? t.charChars / t.charMessages : 0;
    const cacheRate = t.promptTokens ? t.cachedTokens / t.promptTokens : 0;
    const nightShare = t.messages ? nightMessages / t.messages : 0;
    const groupMessages = groups.reduce((s, g) => s + g.messages, 0);
    const avgDuration = t.durationCount ? t.durationMs / t.durationCount : 0;
    const modelsUsed = models.length;
    const modelDenom = t.aiMessages;
    const topSwipeChar = chars.slice().sort((a, b) => b.swipes - a.swipes)[0] || null;
    const topSwipeRateChar = chars.filter((c) => c.messages >= 20).slice().sort((a, b) => (b.swipes / b.messages) - (a.swipes / a.messages))[0] || null;

    const metrics = {
      messages: t.messages,
      nightShare,
      swipes: t.swipes,
      swipeRate: t.swipeMessages ? t.swipes / t.swipeMessages : 0,
      modelsUsed,
      topCharShare,
      avgUserChars,
      avgCharChars,
      groupMessages,
      charCount: chars.length,
      activeDays,
      maxStreak,
      cacheRate,
      avgDuration,
      totalChars: t.userChars + t.charChars,
      reasoningChars: t.reasoningChars,
      tokens: t.tokens,
      sessions: t.sessions
    };

    const identity = this._pickIdentity(metrics);
    const badges = this._buildBadges(metrics);
    const identityCatalog = this._identityCatalog(metrics);
    const badgeCatalog = this._badgeCatalog(metrics);

    return {
      year: this.year,
      generatedAt: Date.now(),
      totals: t,
      metrics,
      byDay: Object.fromEntries(Array.from(this.byDay.entries()).sort((a, b) => (a[0] < b[0] ? -1 : 1))),
      byHour: this.byHour,
      byWeekday: this.byWeekday,
      byMonth: this.byMonth,
      peakHour,
      peakWeekday,
      peakMonth,
      nightMessages,
      nightShare,
      activeDays,
      maxStreak,
      bestStreakStart,
      topDay,
      firstTs: this.firstTs,
      lastTs: this.lastTs,
      firstMessage: this._firstMessage,
      lastMessage: this._lastMessage,
      characters: chars,
      models,
      apis,
      modelTimeline: this.modelTimeline.slice(-80),
      sessions,
      groups,
      words: wordList,
      emojis,
      tags,
      badges,
      identity,
      badgeCatalog,
      identityCatalog,
      milestones: this.milestones,
      longest: this._longest,
      longestUser: this._longestUser,
      longestChar: this._longestChar,
      firstUser: this._firstUser,
      lastUser: this._lastUser,
      topSwipe: this._topSwipe,
      fastest: this._fastest,
      slowest: this._slowest,
      topSwipeChar,
      topSwipeRateChar,
      groupMessages,
      avgUserChars,
      avgCharChars,
      cacheRate,
      avgDuration,
      coverage: {
        model: modelDenom ? t.modelMessages / modelDenom : 0,
        token: t.messages ? t.tokenMessages / t.messages : 0,
        duration: t.messages ? t.durationCount / t.messages : 0,
        reasoning: t.messages ? t.reasoningCount / t.messages : 0,
        cache: t.messages ? t.cacheMessages / t.messages : 0,
        ttft: t.messages ? t.ttftCount / t.messages : 0
      }
    };
  }

  _identityCandidates(m) {
    return [
      { id: "night", title: "深夜酒馆", why: "你的深夜消息占比达到 " + Math.round(m.nightShare * 100) + "%", condition: "深夜（0–6 点）消息占比 ≥ 20%", score: m.nightShare >= 0.2 ? m.nightShare * 120 : 0 },
      { id: "swipe", title: "线程撕裂者", why: "一年重选世界线 " + m.swipes + " 次", condition: "一年重选世界线 ≥ 50 次", score: m.swipes >= 50 ? Math.min(60, m.swipes / 5) : 0 },
      { id: "models", title: "模型尝鲜者", why: "你一共用过 " + m.modelsUsed + " 种不同的模型", condition: "使用过 ≥ 3 种不同模型", score: m.modelsUsed >= 3 ? m.modelsUsed * 5 : 0 },
      { id: "models20", title: "模型大收藏家", why: "你收藏了 " + m.modelsUsed + " 种不同的模型", condition: "使用过 ≥ 20 种不同模型", score: m.modelsUsed >= 20 ? 95 + m.modelsUsed * 0.8 : 0 },
      { id: "models50", title: "行走的中转站", why: "你收集了 " + m.modelsUsed + " 种模型，堪称行走的模型图鉴", condition: "使用过 ≥ 50 种不同模型", score: m.modelsUsed >= 50 ? 160 + m.modelsUsed * 0.8 : 0 },
      { id: "monogamy", title: "专一旅者", why: "超过一半的消息都给了同一个世界", condition: "最活跃的角色卡消息占比 ≥ 50%", score: m.topCharShare >= 0.5 ? m.topCharShare * 70 : 0 },
      { id: "writer", title: "长篇撰写享受者", why: "平均每条消息 " + Math.round(m.avgUserChars) + " 字", condition: "你的消息平均每条 ≥ 60 字", score: m.avgUserChars >= 60 ? Math.min(70, m.avgUserChars / 2) : 0 },
      { id: "quick", title: "继续！不择手段的继续", why: "平均每条消息只有 " + Math.round(m.avgUserChars) + " 字", condition: "你的消息平均每条 ≤ 15 字", score: m.avgUserChars > 0 && m.avgUserChars <= 15 ? 45 - m.avgUserChars : 0 },
      { id: "group", title: "群聊导演", why: "在群聊里留下 " + m.groupMessages + " 条消息", condition: "群聊消息 ≥ 1 条", score: m.groupMessages > 0 ? Math.min(55, m.groupMessages / 20) : 0 },
      { id: "collector", title: "世界收藏家", why: "你踏足过 " + m.charCount + " 个世界", condition: "年度内对话角色卡 ≥ 10 个", score: m.charCount >= 10 ? Math.min(60, m.charCount * 4) : 0 },
      { id: "cards50", title: "回收世间一切故事", why: "你与 " + m.charCount + " 个角色卡聊过天", condition: "年度内对话角色卡 ≥ 50 个", score: m.charCount >= 50 ? 130 + m.charCount * 0.5 : 0 },
      { id: "loyal", title: "常驻居民", why: "一年中活跃了 " + m.activeDays + " 天", condition: "年度活跃天数 ≥ 100 天", score: m.activeDays >= 100 ? m.activeDays / 2 : 0 },
      { id: "cache", title: "古希腊掌管缓存命中的神", why: "缓存命中率 " + Math.round(m.cacheRate * 100) + "%", condition: "prompt cache 命中率 ≥ 30%（仅 TT 记录）", score: m.cacheRate >= 0.3 ? m.cacheRate * 60 : 0 }
    ];
  }

  _pickIdentity(m) {
    const sorted = this._identityCandidates(m).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
    if (!sorted.length) return { id: "traveler", title: "世界旅人", why: "这一年，你走过了属于你的世界线" };
    return { id: sorted[0].id, title: sorted[0].title, why: sorted[0].why };
  }

  _identityCatalog(m) {
    const current = this._pickIdentity(m);
    const list = this._identityCandidates(m).map((x) => ({ id: x.id, title: x.title, why: x.why, condition: x.condition, got: x.score > 0, current: x.id === current.id }));
    if (current.id === "traveler") {
      list.push({ id: "traveler", title: "世界旅人", why: current.why, condition: "以上称号均未达成时自动获得", got: true, current: true });
    }
    return list;
  }

  _badgeCatalog(m) {
    return [
      { id: "first", name: "初来乍到", desc: "2026 年发出了第一条消息", condition: "今年至少有 1 条消息", got: m.messages > 0 },
      { id: "night", name: "夜猫子", desc: "凌晨 0–6 点消息占比超过 20%", condition: "凌晨 0–6 点消息占比 ≥ 20%", got: m.nightShare >= 0.2 },
      { id: "swiper", name: "世界线编织者", desc: "重选世界线达到 100 次", condition: "累计重选世界线 ≥ 100 次", got: m.swipes >= 100 },
      { id: "swiper2", name: "重roll狂魔", desc: "重选世界线达到 500 次", condition: "累计重选世界线 ≥ 500 次", got: m.swipes >= 500 },
      { id: "models", name: "模型忠诚者", desc: "使用过 3 种以上模型", condition: "使用过 ≥ 3 种不同模型", got: m.modelsUsed >= 3 },
      { id: "models10", name: "模型收藏家", desc: "使用过 10 种以上不同的模型", condition: "使用过 ≥ 10 种不同模型", got: m.modelsUsed >= 10 },
      { id: "models20", name: "多就是好", desc: "使用过 20 种以上不同的模型", condition: "使用过 ≥ 20 种不同模型", got: m.modelsUsed >= 20 },
      { id: "models30", name: "中转站本站", desc: "使用过 30 种以上不同的模型", condition: "使用过 ≥ 30 种不同模型", got: m.modelsUsed >= 30 },
      { id: "words", name: "万字解析", desc: "输入与生成合计超过 10 万字", condition: "输入与生成合计 ≥ 100,000 字", got: m.totalChars >= 100000 },
      { id: "words500k", name: "五十万卷宗", desc: "输入与生成合计超过 50 万字", condition: "输入与生成合计 ≥ 500,000 字", got: m.totalChars >= 500000 },
      { id: "words1m", name: "百万字俱乐部", desc: "输入与生成合计超过 100 万字", condition: "输入与生成合计 ≥ 1,000,000 字", got: m.totalChars >= 1000000 },
      { id: "words10m", name: "千万字传说", desc: "输入与生成合计超过 1000 万字", condition: "输入与生成合计 ≥ 10,000,000 字", got: m.totalChars >= 10000000 },
      { id: "group", name: "群聊导演", desc: "在群聊中留下过足迹", condition: "群聊消息 ≥ 1 条", got: m.groupMessages > 0 },
      { id: "streak", name: "RP享受者", desc: "连续活跃 30 天以上", condition: "最长连续活跃 ≥ 30 天", got: m.maxStreak >= 30 },
      { id: "days", name: "常驻居民", desc: "一年中活跃 100 天以上", condition: "年度活跃天数 ≥ 100 天", got: m.activeDays >= 100 },
      { id: "days200", name: "半载常客", desc: "一年中有 200 天以上都在活跃", condition: "年度活跃天数 ≥ 200 天", got: m.activeDays >= 200 },
      { id: "days300", name: "年度全勤之人", desc: "一年中有 300 天以上都在活跃", condition: "年度活跃天数 ≥ 300 天", got: m.activeDays >= 300 },
      { id: "loyal", name: "长情之人", desc: "一半以上消息给了同一个角色卡", condition: "最活跃角色卡消息占比 ≥ 50%", got: m.topCharShare >= 0.5 },
      { id: "collector", name: "世界先遣", desc: "与 10 个以上角色卡对话过", condition: "年度内对话角色卡 ≥ 10 个", got: m.charCount >= 10 },
      { id: "cards30", name: "角色卡漫游者", desc: "与 30 个以上角色卡对话过", condition: "年度内对话角色卡 ≥ 30 个", got: m.charCount >= 30 },
      { id: "cards50", name: "角色卡收藏家", desc: "与 50 个以上角色卡对话过", condition: "年度内对话角色卡 ≥ 50 个", got: m.charCount >= 50 },
      { id: "cache", name: "古希腊掌管缓存命中的神", desc: "缓存命中率超过 30%", condition: "prompt cache 命中率 ≥ 30%（仅 TT 记录）", got: m.cacheRate >= 0.3 },
      { id: "slow", name: "慢工出细活", desc: "平均生成耗时超过 180 秒", condition: "平均生成耗时 ≥ 180 秒", got: m.avgDuration >= 180000 },
      { id: "thinker", name: "雷霆大思考", desc: "模型思考字数超过 100 万字", condition: "模型思考字数 ≥ 1,000,000 字", got: m.reasoningChars >= 1000000 },
      { id: "sessions", name: "多线叙事者", desc: "同时推进 20 条以上会话", condition: "年度内有消息的会话数 ≥ 20 个", got: m.sessions >= 20 },
      { id: "sessions100", name: "线程撕裂者", desc: "一年内有 100 个以上会话冒过泡", condition: "年度内有消息的会话数 ≥ 100 个", got: m.sessions >= 100 }
    ];
  }

  _buildBadges(m) {
    return this._badgeCatalog(m).filter((b) => b.got).map((b) => ({ id: b.id, name: b.name, desc: b.desc }));
  }
}

export async function buildReport(year, opts = {}) {
  const onProgress = typeof opts.onProgress === "function" ? opts.onProgress : null;
  const progress = (p, label) => { if (onProgress) { try { onProgress(p, label); } catch (e) {} } };
  const agg = new Aggregator(year);

  progress(3, "正在读取角色卡列表…");
  const characters = await listCharacters();
  const groups = await listGroups();

  const total = Math.max(1, characters.length + groups.length);
  let done = 0;
  let chatFilesRead = 0;
  let chatFilesSkipped = 0;

  for (const c of characters) {
    const avatar = c && c.avatar ? String(c.avatar) : "";
    const name = c && (c.name || c.char_name) ? String(c.name || c.char_name) : (avatar || "未命名角色");
    if (avatar) {
      try {
        const chats = await listCharacterChats(avatar);
        for (const info of chats) {
          const rawName = info && (info.file_id || info.file_name || "");
          const fileName = String(rawName || "").replace(/\.jsonl$/i, "");
          if (!fileName) continue;
          const lastTs = parseDate(info.last_mes || info.last_message_date);
          if (lastTs != null && lastTs < agg.yearStart) { chatFilesSkipped++; continue; }
          const messages = await getChat(avatar, fileName);
          if (!Array.isArray(messages) || !messages.length) continue;
          chatFilesRead++;
          agg.addChat({ key: avatar, name, avatar, fileName, messages, tags: c.tags, fav: c.fav, createdAt: parseDate(c.create_date) });
        }
      } catch (e) {}
    }
    done++;
    progress(Math.min(90, 5 + (done / total) * 88), "正在整理「" + name + "」的聊天记录…");
  }

  for (const g of groups) {
    const name = g && g.name ? String(g.name) : "群聊";
    const members = Array.isArray(g && g.members) ? g.members : [];
    const chatId = g && (g.chat_id || (Array.isArray(g.chats) && g.chats.length ? g.chats[0] : ""));
    if (chatId) {
      try {
        const messages = await getGroupChat(chatId);
        if (Array.isArray(messages) && messages.length) {
          chatFilesRead++;
          agg.addGroupChat({ id: g.id || name, name, members, messages });
        }
      } catch (e) {}
    }
    done++;
    progress(Math.min(92, 5 + (done / total) * 88), "正在整理群聊「" + name + "」…");
  }

  progress(96, "正在生成你的年度报告…");
  const report = agg.finish();
  report.scanned = { characters: characters.length, groups: groups.length, chatFilesRead, chatFilesSkipped };
  report.fingerprint = [year, characters.length, groups.length, agg.totals.messages, agg.totals.sessions, agg.totals.tokens].join("|");
  progress(100, "完成");
  return report;
}
