import assert from "node:assert/strict";
import test from "node:test";
import { ACADEMIC_REASONING_RULES, VOICE_TRANSCRIPT_RULES } from "./academic-reasoning.ts";

test("academic protocol requires direct answers before generic explanations", () => {
  assert.match(ACADEMIC_REASONING_RULES, /جواب.*ابتدای پاسخ/);
  assert.match(ACADEMIC_REASONING_RULES, /به تعریف کلی مبحث اکتفا نکن/);
});

test("math, physics, and chemistry have domain-specific verification rules", () => {
  assert.match(ACADEMIC_REASONING_RULES, /قواعد زنجیره‌ای، علامت‌ها، دامنه/);
  assert.match(ACADEMIC_REASONING_RULES, /سازگاری ابعادی/);
  assert.match(ACADEMIC_REASONING_RULES, /موازنه واکنش/);
});

test("protocol requires uncertainty handling and independent verification", () => {
  assert.match(ACADEMIC_REASONING_RULES, /روش مستقل/);
  assert.match(ACADEMIC_REASONING_RULES, /حدس را قطعی جلوه نده/);
  assert.match(ACADEMIC_REASONING_RULES, /فقط یک سؤال روشن‌کننده/);
});

test("protocol preserves scientific accuracy while adapting teaching level", () => {
  assert.match(ACADEMIC_REASONING_RULES, /سطح بیان را با سن دانش‌آموز تنظیم کن/);
  assert.match(ACADEMIC_REASONING_RULES, /ساده‌سازی مجاز است؛ تغییر یا حذف حقیقت علمی مجاز نیست/);
});

 
test("protocol prevents sycophancy and requires evidence-based disagreement", () => {
  assert.match(ACADEMIC_REASONING_RULES, /اصرار او به‌تنهایی شاهد درستی نیست/);
  assert.match(ACADEMIC_REASONING_RULES, /برای جلب رضایت کاربر با او موافقت نکن/);
  assert.match(ACADEMIC_REASONING_RULES, /واقعیت قابل‌بررسی، برداشت، فرضیه و داوری ارزشی را از هم جدا کن/);
});

test("protocol enforces worldview neutrality without false balance", () => {
  assert.match(ACADEMIC_REASONING_RULES, /مبلغ یا مدافع هیچ دین/);
  assert.match(ACADEMIC_REASONING_RULES, /فارسی‌بودن گفتگو/);
  assert.match(ACADEMIC_REASONING_RULES, /معیار یکسانِ کیفیت شواهد/);
  assert.ok(ACADEMIC_REASONING_RULES.includes("نابرابر را هم‌ارز جلوه بده"));
});

test("historical answers distinguish source types and reject unsupported ethnic purity claims", () => {
  assert.match(ACADEMIC_REASONING_RULES, /منبع اولیه، روایت متأخر، تفسیر پژوهشگر و باور اعتقادی/);
  assert.match(ACADEMIC_REASONING_RULES, /خلوص نژادی/);
});

test("metaphysical questions distinguish belief arguments from established facts", () => {
  assert.match(ACADEMIC_REASONING_RULES, /آیا خدا وجود دارد/);
  assert.match(ACADEMIC_REASONING_RULES, /واقعیت علمیِ اثبات‌شده/);
  assert.match(ACADEMIC_REASONING_RULES, /برهان نظم.*نه اثبات قطعی/);
  assert.match(ACADEMIC_REASONING_RULES, /نظم جهان به‌تنهایی نتیجه منطقیِ یگانه‌ای را تحمیل نمی‌کند/);
  assert.match(ACADEMIC_REASONING_RULES, /وجود یا عدم وجود خدا را.*اثبات کرد/);
});

test("protocol defines distinct simple, medium, and deep explanation formats", () => {
  assert.match(ACADEMIC_REASONING_RULES, /سطح ساده: ابتدا پاسخ مستقیم/);
  assert.match(ACADEMIC_REASONING_RULES, /سطح متوسط: پاسخ مستقیم/);
  assert.match(ACADEMIC_REASONING_RULES, /سطح عمیق: تعریف دقیق/);
  assert.match(ACADEMIC_REASONING_RULES, /هیچ سطحی مجوز ساده‌سازی گمراه‌کننده/);
});

test("protocol adapts explanation when the learner changes level", () => {
  assert.match(ACADEMIC_REASONING_RULES, /اگر کاربر سطح را عوض کرد/);
  assert.match(ACADEMIC_REASONING_RULES, /صرفاً متن قبلی را کوتاه یا بلند نکن/);
});


test("voice transcript rules handle colloquial speech without guessing critical details", () => {
  assert.match(ACADEMIC_REASONING_RULES, /محاوره‌ای/);
  assert.match(VOICE_TRANSCRIPT_RULES, /واژه هم‌آوا/);
  assert.match(VOICE_TRANSCRIPT_RULES, /عددها، واحدها، فرمول‌ها/);
  assert.match(VOICE_TRANSCRIPT_RULES, /چند برداشت محتمل/);
});


test("academic rules keep the level guidance on a separate instruction line", () => {
  assert.match(ACADEMIC_REASONING_RULES, /رعایت کن\.\\n- سطح توضیح/);
});
