"use strict";

// The words a film or a page puts in front of people (narration lines, on-screen cards, page copy),
// checked before a render or a review:
//   budgets   narration within runtime x 4/3 words (2 characters a word for Chinese) up to 3 min,
//             110-140 words a minute beyond; a line within 9 words (18 characters); a card within
//             6 words (12 characters) and on screen for 0.6 s + 0.25 s a word (0.125 s a character)
//   dashes    an em dash, or an en dash or double hyphen used as a dash, in English copy
//   tells     phrases and shapes that make copy read as generated, in English and Chinese: stock
//             cliches, "not X but Y", staged run-ups, inflated and sales words, questions to the
//             viewer, three-word abstract lists, stacked exclamation marks
// A tell is a question, not a ban: a quote, a name or a character's own voice keeps it with a
// reason in the review. Budgets and dashes after cinecode's writing rules (sarpstar/cinecode, MIT);
// the pattern lists are written here.

const SCOPE = "words";
const NARRATION_WORDS_PER_SEC = 4 / 3;
const LONG_FILM_SEC = 180;
const LONG_WORDS_PER_MIN = [110, 140];
const LINE_WORDS = 9;
const CARD_WORDS = 6;
const CARD_BASE_SEC = 0.6;
const CARD_PER_WORD_SEC = 0.25;
const CHARS_PER_WORD = 2;

const EN_TELLS = [
  [/\bin a world where\b/i, "cliche: 'in a world where'"],
  [/\bjourney\b/i, "cliche: journey as a metaphor"],
  [/\bwhat if\b/i, "cliche: 'what if'"],
  [/\bevery moment counts\b|\bagainst all odds\b|\bthe rest is history\b|\bnothing (?:will|would) ever be the same\b/i, "cliche: stock line"],
  [/\bwhere \w+ meets \w+\b/i, "cliche: 'where X meets Y'"],
  [/\b(?:embark|unlock|unleash|dive into|delve|elevate|empower|supercharge|revolutioni[sz]e|redefine)\b/i, "inflated verb"],
  [/\b(?:tapestry|testament|seamless(?:ly)?|cutting-edge|game[- ]changer|next[- ]level|timeless|unforgettable|breathtaking|vibrant|stunning|effortless(?:ly)?)\b/i, "inflated word"],
  [/\bnot (?:just|only|merely|simply)\b|\bit'?s not\b.{1,40}\bit'?s\b/i, "shape: 'not X but Y'"],
  [/\bimagine\b|\blet'?s\b|\bhere'?s the thing\b/i, "run-up: staged opener"],
  [/\bthe real question\b|\bat its core\b|\bwhat really matters\b/i, "saying: sounds deep, says little"],
  [/\bhave you ever\b|\bever wondered\b/i, "run-up: question to the viewer"],
  [/\b(?:don'?t miss|act now|discover more|limited time|join (?:the|our) (?:revolution|movement))\b/i, "sales language"],
];
const ZH_TELLS = [
  [/在一个.{0,12}的世界(?:里|中)/, "套话: 在一个……的世界里"],
  [/旅程|征程/, "套话: 把经历说成旅程"],
  [/如果.{0,10}会怎样|假如.{0,10}会怎样/, "套话: 如果……会怎样"],
  [/不(?:仅|只)(?:仅|是)?.{0,24}(?:更是|而是|还是)|不是.{1,24}而是/, "句式: 不是 X 而是 Y"],
  [/想象一下|让我们|一起来|你有没有想过|你是否(?:曾经)?/, "铺垫: 摆出来的开场或对观众提问"],
  [/赋能|颠覆|重新定义|极致|无与伦比|前所未有|震撼|匠心|开启.{0,8}新篇章|引领未来|一站式|全方位|打造|焕新|蜕变/, "空泛或夸大的词"],
  [/见证.{0,6}(?:奇迹|历史)|一切都变了|从此不同/, "套话: 一切都变了"],
  [/立即(?:体验|抢购|下载)|不容错过|限时|错过就/, "促销用语"],
  [/核心(?:在于|是)|真正重要的是|归根结底/, "说法: 听着深, 说得少"],
];

const hasHan = (text) => /[㐀-鿿]/.test(text);
const hanCount = (text) => (text.match(/[㐀-鿿]/g) || []).length;
const latinWords = (text) => (text.replace(/[㐀-鿿]/g, " ").match(/[A-Za-z0-9À-ɏ]+(?:['’-][A-Za-z0-9À-ɏ]+)*/g) || []).length;
// Word count with Chinese characters counted at CHARS_PER_WORD a word, so one budget serves both.
function words(text) {
  return latinWords(text) + hanCount(text) / CHARS_PER_WORD;
}

function language(text, preferred) {
  if (preferred && preferred !== "auto") return preferred;
  const han = hanCount(text);
  const latin = latinWords(text);
  return han >= latin * CHARS_PER_WORD ? "zh" : "en";
}

function dashFinding(text, lang) {
  if (text.includes("—") && lang !== "zh") return "an em dash";
  if (/—/.test(text) && lang === "zh" && !/——/.test(text)) return "a single em dash";
  if (/(?<!\d)\s*–\s*(?!\d)|\s–\s/.test(text)) return "an en dash used as a dash";
  if (/\w\s*--\s*\w/.test(text)) return "a double hyphen used as a dash";
  return null;
}

function tells(text, lang) {
  const found = [];
  const lists = lang === "zh" ? [ZH_TELLS, EN_TELLS] : [EN_TELLS, ZH_TELLS];
  for (const list of lists) for (const [pattern, label] of list) if (pattern.test(text)) found.push(label);
  if (/[!！]{2,}/.test(text)) found.push("stacked exclamation marks");
  if (/[?？]\s*$/.test(text.trim())) found.push("rhetorical question");
  if (/\b[a-z]+(?:ness|ity|ion|ment|ence|ance)\b,\s*[a-z]+(?:ness|ity|ion|ment|ence|ance)\b,?\s*(?:and|&)\s*[a-z]+(?:ness|ity|ion|ment|ence|ance)\b/i.test(text)) found.push("three-word abstract list");
  return [...new Set(found)];
}

const FIX = {
  "words-dash": "Replace the dash with a comma, a full stop, a colon or a line break; a narrator reads them as pauses anyway. A range between two numbers (1–3) stays.",
  "words-tell": "Say the concrete thing instead: the object, the action, the number. Keep the phrase only when it is a quote, a name or the voice of a character, and say so in the review.",
  "words-narration-over": "Cut lines until the narration fits the budget: one idea per line, the picture says the rest. A long narrated film may run 110-140 words a minute.",
  "words-line-long": "Split the line at its second idea, or cut it to the words the picture does not already say.",
  "words-card-long": "Cut the card to 6 words (12 characters), or split it into two cards.",
  "words-card-short": "Keep the card on screen for 0.6 s plus 0.25 s a word (0.125 s a Chinese character), or cut words until the time it has is enough.",
};

// entries: [{ text, kind: "narration" | "screen" | "copy", atSec?, endSec?, id? }]
function checkWords(entries, options = {}) {
  const findings = [];
  const add = (code, severity, message, entry) => findings.push({ code, severity, message, fix: FIX[code], ...(entry?.id ? { target: entry.id } : {}), ...(entry?.atSec !== undefined ? { atSec: entry.atSec } : {}) });
  const quote = (text) => (text.length > 48 ? `${text.slice(0, 45)}...` : text);
  for (const entry of entries) {
    const text = String(entry.text || "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const lang = language(text, options.lang);
    const dash = dashFinding(text, lang);
    if (dash) add("words-dash", "error", `"${quote(text)}" uses ${dash}`, entry);
    for (const label of tells(text, lang)) add("words-tell", "warn", `"${quote(text)}": ${label}`, entry);
    const count = words(text);
    if (entry.kind === "narration" && count > LINE_WORDS) add("words-line-long", "warn", `"${quote(text)}" is ${lang === "zh" ? `${hanCount(text)} characters` : `${Math.round(count)} words`} (at most ${lang === "zh" ? `${LINE_WORDS * CHARS_PER_WORD} characters` : `${LINE_WORDS} words`})`, entry);
    if (entry.kind === "screen") {
      if (count > CARD_WORDS) add("words-card-long", "warn", `the card "${quote(text)}" holds ${lang === "zh" ? `${hanCount(text)} characters` : `${Math.round(count)} words`} (at most ${lang === "zh" ? `${CARD_WORDS * CHARS_PER_WORD} characters` : `${CARD_WORDS} words`})`, entry);
      if (Number.isFinite(entry.atSec) && Number.isFinite(entry.endSec)) {
        const need = CARD_BASE_SEC + CARD_PER_WORD_SEC * count;
        const shown = entry.endSec - entry.atSec;
        // Layout samples come five times a second: allow one sample of slack.
        if (shown + 0.2 < need && !entry.moving) add("words-card-short", "warn", `the card "${quote(text)}" is legible for ${shown.toFixed(2)}s; reading it takes ${need.toFixed(2)}s`, entry);
      }
    }
  }
  const narration = entries.filter((entry) => entry.kind === "narration");
  let budget = null;
  if (narration.length && options.durationSec > 0) {
    const total = narration.reduce((sum, entry) => sum + words(String(entry.text || "")), 0);
    const limit = options.durationSec <= LONG_FILM_SEC ? options.durationSec * NARRATION_WORDS_PER_SEC : (options.durationSec / 60) * LONG_WORDS_PER_MIN[1];
    budget = { words: Math.round(total), limit: Math.round(limit), durationSec: options.durationSec };
    if (total > limit + 0.5) add("words-narration-over", "warn", `the narration is ${Math.round(total)} words for ${options.durationSec}s (at most ${Math.round(limit)}; Chinese counts 2 characters a word)`);
  }
  return { status: findings.some((finding) => finding.severity === "error") ? "failed" : "passed", findings, ...(budget ? { budget } : {}) };
}

// Plain text from HTML: scripts, styles and tags removed, block ends as line breaks.
function htmlText(html) {
  return String(html)
    .replace(/<(script|style|noscript|template)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(br|\/p|\/h[1-6]|\/li|\/div|\/section|\/button|\/a|\/td|\/th|\/figcaption|\/blockquote)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;|&apos;/g, "'").replace(/&mdash;/g, "—").replace(/&ndash;/g, "–")
    .split(/\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
}

// On-screen cards from the film layout capture: each text run's first and last legible sample.
function screenCards(layout) {
  const cards = new Map();
  for (const sample of layout?.samples || []) {
    for (const run of sample.runs || []) {
      if (!run.text || run.occluded || run.opacity < 0.5) continue;
      const key = `${run.id}|${run.text}`;
      const card = cards.get(key) || { id: run.id, text: run.text, kind: "screen", atSec: sample.atSec, endSec: sample.atSec, positions: new Set() };
      card.endSec = sample.atSec;
      card.positions.add(JSON.stringify(run.rects?.[0]?.slice(0, 2) || []));
      cards.set(key, card);
    }
  }
  // Text that travels across the frame (a ticker, a crawl) is read while it moves: no reading-time check.
  return [...cards.values()].map(({ positions, ...card }) => ({ ...card, ...(positions.size > 3 ? { moving: true } : {}) }));
}

module.exports = { FIX, SCOPE, checkWords, htmlText, screenCards, words };
