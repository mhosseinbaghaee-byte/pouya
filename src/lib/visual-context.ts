/**
 * Preserve the active educational subject for visual and conversational follow-ups.
 */
const FOLLOW_UP_VISUAL =
  /(نشان\\s*بده|نشون(?:م)?\\s*بده|نمایش\\s*بده|عکس(?:ش|شو|ش\\s*رو|ش\\s*را)|تصویر(?:ش|شو|ش\\s*رو|ش\\s*را)|شکلش|بکش|رسم\\s*کن|از\\s*نزدیک|نزدیک(?:تر)?|بزرگ(?:تر)?|واضح(?:تر)?|جزئیات|زوم|بزرگنمایی|همین|این\\s*(?:شکل|تصویر|نمودار)|همون\\s*(?:شکل|تصویر|نمودار)|با\\s+نمودار\\s+(?:توضیح|نشون|نشان|بکش|رسم|نمایش))/i;
const EXPLICIT_SUBJECT = /(?:ساختار|نمودار|شکل|مدل|تصویر|عکس)\\s+(?!ش(?:\\s|$)|آن|این|همان|همون|اون)([\\p{L}\\p{N}]{2,})/u;
const GENERIC_VISUAL_REQUEST = /^(?:با\\s+)?(?:نمودار|شکل|تصویر)(?:\\s+(?:توضیح|نشون|نشان|بکش|رسم|نمایش|برام|رو|را))/u;
const NEW_TOPIC_CUE = /(اما|ولی|حالا|موضوع\\s*دیگه|سوال\\s*بعدی|درباره\\s+.{2,}|در\\sمورد\\s+.{2,})/i;
const TOPIC_RECALL_QUESTION = /(الان|حالا)?\\s*(?:ما\\s*)?(?:داریم\\s*)?(?:درباره|در\\s*مورد|راجع\\s*به)\\s*(?:چی|چه\\s*چیزی|چه\\s*موضوعی)\\s*(?:حرف\\s*می\\s*زنیم|صحبت\\s*می\\s*کنیم|بود|هستیم)?|موضوع(?:مون|مان)?\\s*(?:چی|چیه|چیست)/i;
const FOLLOW_UP_ONLY = /^(?:یعنی\\s*چی|چرا|مثال\\s*بزن|بیشتر\\s*بگو|ادامه\\s*بده|همین\\s*(?:اطلاعات|چیزی)\\s*یعنی\\s*چی|اون|همونو\\s*توضیح\\s*بده|اختاپوس\\s*دیگه)[؟?! .]*$/i;

function normalize(s: string): string {
  return s.toLowerCase().replace(/\\u200c/g, "").replace(/[ي]/g, "ی").replace(/[ك]/g, "ک").replace(/\\s+/g, " ").trim();
}

function isExplicitSubject(text: string): boolean {
  return EXPLICIT_SUBJECT.test(text) && !GENERIC_VISUAL_REQUEST.test(text);
}

function isVisualFollowUp(text: string): boolean {
  return FOLLOW_UP_VISUAL.test(text) && !isExplicitSubject(text);
}

function extractTopic(message: string): string | null {
  const value = normalize(message).replace(/[؟?!،؛,.]/g, " ").replace(/\\s+/g, " ").trim();
  const about = value.match(/(?:درباره|در\\s*مورد|راجع\\s*به)\\s+(.+?)(?:\\s+(?:چه|چی|چیه|چیست|چطور|چگونه|کجاست|کیست|کیه)|$)/);
  if (about?.[1]) return about[1].replace(/^(?:دانستنی|دانستنی\\s+علمی|یک\\s+واقعیت\\s+علمی)\\s*/i, "").trim();
  const question = value.match(/^(.+?)\\s+(?:چه|چی|چیه|چیست|چطور|چگونه|کجاست|کیست|کیه)(?:\\s|$)/);
  if (question?.[1]) return question[1].trim();
  return null;
}

export function conversationTopicReply(current: string, previousUserMessages: string[] = []): string | null {
  if (!TOPIC_RECALL_QUESTION.test(normalize(current))) return null;
  const previous = [...previousUserMessages].reverse();
  for (const message of previous) {
    const value = normalize(message);
    if (!value || TOPIC_RECALL_QUESTION.test(value) || FOLLOW_UP_ONLY.test(value) || isVisualFollowUp(value)) continue;
    const topic = extractTopic(value);
    if (topic && topic.length <= 60) return `الان داریم درباره «${topic}» صحبت می‌کنیم.`;
  }
  return null;
}

export function visualQueryWithContext(current: string, previousUserMessages: string[] = [], currentHasSpecificMatch = false): string {
  const now = normalize(current);
  if (!now || currentHasSpecificMatch || isExplicitSubject(now) || !isVisualFollowUp(now) || NEW_TOPIC_CUE.test(now)) return current;
  const priorTopic = [...previousUserMessages].reverse().map(normalize).find((message) => message.length >= 3 && !isVisualFollowUp(message) && !FOLLOW_UP_ONLY.test(message) && !NEW_TOPIC_CUE.test(message));
  return priorTopic ? current + "\\n" + priorTopic : current;
}
