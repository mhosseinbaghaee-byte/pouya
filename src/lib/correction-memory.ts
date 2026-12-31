const KEY = "pouya-verified-corrections-v1";
const MAX_CORRECTIONS = 40;

export type VerifiedCorrection = {
  id: string;
  question: string;
  originalAnswer: string;
  feedback: string;
  correctedAnswer: string;
  status: "confirmed" | "partially_confirmed";
  rationale: string;
  verifiedAt: string;
};

type Store = { corrections: VerifiedCorrection[] };

function normalize(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[؟?!.,،؛:؛(){}"'«»]/g, " ")
    .replaceAll("[", " ")
    .replaceAll("]", " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("fa");
}

const STOPWORDS = new Set([
  "چیست", "چیه", "یعنی", "چه", "است", "هست", "می", "شود", "شده", "را", "از", "به", "در", "برای",
  "لطفا", "بگو", "توضیح", "ده", "کن", "کنید", "میشه", "میشود", "بودن", "یک", "این", "آن", "من",
  "تو", "ما", "شما", "و", "یا", "که", "اگر", "آیا", "درباره", "مورد", "تعریف", "معنی", "مفهوم",
  "دلیل", "علت", "چرا", "چگونه", "چطور", "روش", "مراحل", "حساب", "محاسبه", "چند", "مقدار",
  "فرق", "تفاوت", "مقایسه", "فرمول", "راست", "واقعاً", "واقعا",
]);

type QuestionIntent = "definition" | "why" | "process" | "calculation" | "comparison" | "other";

function questionIntent(value: string): QuestionIntent {
  if (/(تفاوت|فرق|مقایسه|کدام بهتر)/.test(value)) return "comparison";
  if (/(محاسبه|حساب|چند|مقدار|فرمول)/.test(value)) return "calculation";
  if (/(چرا|علت|دلیل|به چه علت)/.test(value)) return "why";
  if (/(چگونه|چطور|روش|مراحل|چجوری|چجور)/.test(value)) return "process";
  if (/(چیست|چیه|یعنی چه|تعریف|معنی)/.test(value)) return "definition";
  return "other";
}

function contentTokens(value: string): Set<string> {
  return new Set(normalize(value).split(" ").filter((token) => token.length > 1 && !STOPWORDS.has(token)));
}

function paraphraseScore(a: string, b: string): number {
  const left = contentTokens(a), right = contentTokens(b);
  if (!left.size || !right.size) return 0;
  const shared = [...left].filter((token) => right.has(token)).length;
  return (2 * shared) / (left.size + right.size);
}

function read(): Store {
  if (typeof window === "undefined") return { corrections: [] };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { corrections: [] };
    const parsed = JSON.parse(raw) as Store;
    if (!parsed || !Array.isArray(parsed.corrections)) return { corrections: [] };
    return {
      corrections: parsed.corrections.filter((item) =>
        item && typeof item.id === "string" &&
        typeof item.question === "string" &&
        typeof item.originalAnswer === "string" &&
        typeof item.feedback === "string" &&
        typeof item.correctedAnswer === "string" &&
        typeof item.rationale === "string" &&
        (item.status === "confirmed" || item.status === "partially_confirmed")
      ).slice(0, MAX_CORRECTIONS),
    };
  } catch {
    return { corrections: [] };
  }
}

function write(store: Store): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function saveVerifiedCorrection(input: Omit<VerifiedCorrection, "id" | "verifiedAt">): boolean {
  const questionKey = normalize(input.question);
  if (!questionKey || questionKey.length < 4 || !input.correctedAnswer.trim()) return false;
  const store = read();
  const item: VerifiedCorrection = {
    ...input,
    id: `correction-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    verifiedAt: new Date().toISOString(),
  };
  const existing = store.corrections.filter((x) => normalize(x.question) !== questionKey);
  return write({ corrections: [item, ...existing].slice(0, MAX_CORRECTIONS) });
}

export function findVerifiedCorrection(question: string): VerifiedCorrection | null {
  const key = normalize(question);
  if (!key) return null;
  const corrections = read().corrections;
  const exact = corrections.find((item) => normalize(item.question) === key);
  if (exact) return exact;

  const intent = questionIntent(key);
  if (intent === "other") return null;
  const candidates = corrections
    .filter((item) => questionIntent(normalize(item.question)) === intent)
    .map((item) => ({ item, score: paraphraseScore(key, item.question) }))
    .filter((candidate) => candidate.score >= 0.9)
    .sort((a, b) => b.score - a.score);
  if (!candidates.length) return null;
  if (candidates.length > 1 && candidates[0].score - candidates[1].score < 0.08) return null;
  return candidates[0].item;
}

export function listVerifiedCorrections(): VerifiedCorrection[] {
  return read().corrections;
}

export function deleteVerifiedCorrection(id: string): boolean {
  const store = read();
  return write({ corrections: store.corrections.filter((item) => item.id !== id) });
}

export function correctionBriefForPrompt(question: string): string {
  const item = findVerifiedCorrection(question);
  if (!item) return "";
  return [
    "اصلاح تأییدشده از بازخورد قبلی (برای سؤال دقیق یا صورت‌بندی بسیار نزدیک با همان نوع درخواست):",
    `سؤال: ${item.question.slice(0, 600)}`,
    `پاسخ قبلی: ${item.originalAnswer.slice(0, 500)}`,
    `بازخورد: ${item.feedback.slice(0, 600)}`,
    `پاسخ اصلاح‌شده: ${item.correctedAnswer.slice(0, 2600)}`,
    `دلیل تأیید: ${item.rationale.slice(0, 400)}`,
    "فقط اگر منظور و نوع درخواست واقعاً یکسان است از این اصلاح استفاده کن؛ شباهت واژه‌ها به‌تنهایی کافی نیست. سؤال متفاوت را با این سابقه پاسخ نده و شواهد تازه را مستقل بررسی کن.",
  ].join("\n").slice(0, 5200);
}
