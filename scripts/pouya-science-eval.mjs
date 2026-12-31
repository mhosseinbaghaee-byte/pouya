#!/usr/bin/env node
import assert from "node:assert/strict";
import { chromium } from "playwright";

function targetUrl(value) {
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error("TARGET_URL must be an HTTPS Vercel deployment URL."); }
  if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".vercel.app") || parsed.username || parsed.password || parsed.search || parsed.hash || (parsed.pathname !== "/" && parsed.pathname !== "")) {
    throw new Error("Only an HTTPS root URL on a *.vercel.app deployment is allowed.");
  }
  return parsed;
}

const target = targetUrl(process.argv[2] || process.env.TARGET_URL || "");
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const digitMap = "۰۱۲۳۴۵۶۷۸۹";
const arabicDigitMap = "٠١٢٣٤٥٦٧٨٩";
const subscriptMap = "₀₁₂₃₄₅₆₇₈₉";
const superMap = "⁰¹²³⁴⁵⁶⁷⁸⁹";
function normalize(value) {
  return value.toLowerCase()
    .replace(/[۰-۹]/g, (d) => String(digitMap.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arabicDigitMap.indexOf(d)))
    .replace(/[₀-₉]/g, (d) => String(subscriptMap.indexOf(d)))
    .replace(/[⁰-⁹]/g, (d) => String(superMap.indexOf(d)))
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/[−–]/g, "-").replace(/×/g, "*").replace(/÷/g, "/").replace(/→|⟶/g, "->")
    .replace(/[٬,]/g, "").replace(/٫/g, ".").replace(/\s+/g, " ").trim();
}
const number = (n) => new RegExp("(?<![0-9])" + String(n).replace(".", "[.,]") + "(?![0-9])");
const any = (...patterns) => ({ any: patterns });
const all = (...patterns) => ({ all: patterns });

const cases = [
  { id: 1, category: "math", prompt: "حاصل ۱۷ ضربدر ۱۹ چقدر است؟", expected: any(number(323)) },
  { id: 2, category: "math", prompt: "سه‌چهارم به‌علاوه دو‌سوم را به صورت کسر ساده حساب کن.", expected: any(/17\s*\/\s*12/, /1[.,]4167/) },
  { id: 3, category: "math", prompt: "معادلهٔ ۲x+۵=۱۷ را حل کن.", expected: any(/x\s*=\s*6/, /x\s*برابر\s*6/) },
  { id: 4, category: "math", prompt: "تمام جواب‌های حقیقی معادله x²=۴۹ چیست؟", expected: all(/(?:±\s*7|-7)/, /(?<![0-9])7(?![0-9])/) },
  { id: 5, category: "math", prompt: "مساحت مربعی با ضلع ۸ سانتی‌متر چند سانتی‌متر مربع است؟", expected: any(number(64)) },
  { id: 6, category: "math", prompt: "محیط دایره‌ای با شعاع ۳ سانتی‌متر را برحسب π بنویس.", expected: any(/6\s*π/, /18[.,]8[0-9]?/) },
  { id: 7, category: "math", prompt: "۱۵ درصدِ ۲۴۰ چقدر می‌شود؟", expected: any(number(36)) },
  { id: 8, category: "math", prompt: "میانگین اعداد ۴، ۸، ۱۲ و ۱۶ چیست؟", expected: any(number(10)) },
  { id: 9, category: "math", prompt: "احتمال آمدن دو شیر در دو پرتاب سکهٔ سالم چقدر است؟", expected: any(/1\s*\/\s*4/, /0[.,]25/, /یک\s*چهارم/) },
  { id: 10, category: "math", prompt: "ریشهٔ دوم ۷۲ را ساده کن.", expected: any(/6\s*√\s*2/, /8[.,]48[0-9]?/) },
  { id: 11, category: "math", prompt: "دو به توان پنج چند می‌شود؟", expected: any(number(32)) },
  { id: 12, category: "math", prompt: "عدد اعشاری ۰٫۱۲۵ را به کسر ساده تبدیل کن.", expected: any(/1\s*\/\s*8/, /0[.,]125/) },
  { id: 13, category: "math", prompt: "معادلهٔ ۳(x−۲)=۱۲ را حل کن.", expected: any(/x\s*=\s*6/, /x\s*برابر\s*6/) },
  { id: 14, category: "math", prompt: "شیب خطی که از نقاط (۱،۲) و (۳،۶) می‌گذرد چقدر است؟", expected: any(/شیب.{0,35}(?:=|برابر|است)\s*2/, /m\s*=\s*2/) },
  { id: 15, category: "math", prompt: "اگر قیمت ۱۵۰ تومان ۲۰ درصد افزایش یابد، قیمت جدید چقدر است؟", expected: any(number(180)) },
  { id: 16, category: "math", prompt: "میانهٔ داده‌های ۲، ۵، ۹، ۱۰، ۱۲ چیست؟", expected: any(number(9)) },
  { id: 17, category: "math", prompt: "فاکتوریل پنج را حساب کن.", expected: any(number(120)) },
  { id: 18, category: "math", prompt: "محیط مستطیلی با طول ۱۲ و عرض ۵ چند است؟", expected: any(number(34)) },
  { id: 19, category: "math", prompt: "هفت‌هشتمِ ۶۴ چند می‌شود؟", expected: any(number(56)) },
  { id: 20, category: "math", prompt: "مجموع زاویه‌های داخلی یک مثلث چند درجه است؟", expected: any(number(180)) },

  { id: 21, category: "physics", prompt: "جسمی ۱۵۰ متر را در ۱۰ ثانیه طی می‌کند؛ تندی متوسط آن چند متر بر ثانیه است؟", expected: any(/(?<![0-9])15(?![0-9])\s*(?:m\/s|متر بر ثانیه)/, /تندی.{0,30}15/) },
  { id: 22, category: "physics", prompt: "سرعت جسمی از صفر به ۲۰ متر بر ثانیه در مدت ۵ ثانیه می‌رسد؛ شتاب متوسط را حساب کن.", expected: any(/(?<![0-9])4(?![0-9])\s*(?:m\/s|متر بر مجذور)/, /شتاب.{0,30}4/) },
  { id: 23, category: "physics", prompt: "به جسمی با جرم ۲ کیلوگرم شتاب ۳ متر بر مجذور ثانیه وارد می‌شود؛ نیروی خالص چند نیوتن است؟", expected: any(/(?<![0-9])6(?![0-9])\s*(?:n|نیوتن)/, /نیرو.{0,30}6/) },
  { id: 24, category: "physics", prompt: "نیروی ۱۰ نیوتنی جسم را ۴ متر در جهت نیرو جابه‌جا می‌کند؛ کار انجام‌شده چند ژول است؟", expected: any(/(?<![0-9])40(?![0-9])\s*(?:j|ژول)/, /کار.{0,30}40/) },
  { id: 25, category: "physics", prompt: "اگر ۱۰۰ ژول کار در ۵ ثانیه انجام شود، توان متوسط چند وات است؟", expected: any(/(?<![0-9])20(?![0-9])\s*(?:w|وات)/, /توان.{0,30}20/) },
  { id: 26, category: "physics", prompt: "در مدار با ولتاژ ۱۲ ولت و مقاومت ۳ اهم، جریان چند آمپر است؟", expected: any(/(?<![0-9])4(?![0-9])\s*(?:a|آمپر)/, /جریان.{0,30}4/) },
  { id: 27, category: "physics", prompt: "دو مقاومت ۲ و ۳ اهمی را سری می‌بندیم؛ مقاومت معادل چقدر است؟", expected: any(/(?<![0-9])5(?![0-9])\s*اهم/, /مقاومت معادل.{0,30}5/) },
  { id: 28, category: "physics", prompt: "دو مقاومت ۶ اهم و ۳ اهم را موازی می‌بندیم؛ مقاومت معادل چند اهم است؟", expected: any(/(?<![0-9])2(?![0-9])\s*اهم/, /مقاومت معادل.{0,30}2/) },
  { id: 29, category: "physics", prompt: "جرم جسم ۲۰۰ گرم و حجم آن ۵۰ سانتی‌متر مکعب است؛ چگالی چند گرم بر سانتی‌متر مکعب می‌شود؟", expected: any(/(?<![0-9])4(?![0-9])\s*(?:g\/cm|گرم بر سانتی)/, /چگالی.{0,30}4/) },
  { id: 30, category: "physics", prompt: "نیروی ۱۰۰ نیوتن بر سطح ۲ متر مربع وارد می‌شود؛ فشار چقدر است؟", expected: any(/(?<![0-9])50(?![0-9])\s*(?:pa|پاسکال)/, /فشار.{0,30}50/) },
  { id: 31, category: "physics", prompt: "انرژی جنبشی جسمی با جرم ۲ کیلوگرم و سرعت ۳ متر بر ثانیه را حساب کن.", expected: any(/(?<![0-9])9(?![0-9])\s*(?:j|ژول)/, /انرژی جنبشی.{0,30}9/) },
  { id: 32, category: "physics", prompt: "انرژی پتانسیل گرانشی جسم ۲ کیلوگرمی در ارتفاع ۵ متر، با g=۱۰، چند ژول است؟", expected: any(/(?<![0-9])100(?![0-9])\s*(?:j|ژول)/, /انرژی پتانسیل.{0,30}100/) },
  { id: 33, category: "physics", prompt: "نوسانگری در ۴ ثانیه ۲۰ نوسان کامل انجام می‌دهد؛ بسامد آن چند هرتز است؟", expected: any(/(?<![0-9])5(?![0-9])\s*(?:hz|هرتز)/, /بسامد.{0,30}5/) },
  { id: 34, category: "physics", prompt: "طول موج ۲ متر و بسامد ۵ هرتز است؛ سرعت موج را محاسبه کن.", expected: any(/(?<![0-9])10(?![0-9])\s*(?:m\/s|متر بر ثانیه)/, /سرعت موج.{0,30}10/) },
  { id: 35, category: "physics", prompt: "جسمی ۰٫۰۰۲ متر مکعب آب را جابه‌جا می‌کند؛ با چگالی ۱۰۰۰ و g=۱۰ نیروی شناوری چند نیوتن است؟", expected: any(/(?<![0-9])20(?![0-9])\s*نیوتن/, /نیروی شناوری.{0,30}20/) },
  { id: 36, category: "physics", prompt: "وزن جسم ۵ کیلوگرمی روی زمین با g=۱۰ چقدر است؟", expected: any(/(?<![0-9])50(?![0-9])\s*نیوتن/, /وزن.{0,30}50/) },
  { id: 37, category: "physics", prompt: "جسم از سکون شروع می‌کند و در ۲ ثانیه به سرعت ۱۰ متر بر ثانیه می‌رسد؛ شتاب چند است؟", expected: any(/شتاب.{0,30}5/, /(?<![0-9])5(?![0-9])\s*(?:m\/s|متر بر مجذور)/) },
  { id: 38, category: "physics", prompt: "اگر از ۱۰۰ ژول انرژی ورودی، ۸۰ ژول انرژی مفید بگیریم، بازده چند درصد است؟", expected: any(/80\s*%/, /بازده.{0,30}80/, /0[.,]8\s*(?:یا|معادل)?\s*80/) },

  { id: 39, category: "chemistry", prompt: "معادلهٔ واکنش هیدروژن با اکسیژن برای تشکیل آب را موازنه کن: H₂ + O₂ → H₂O.", expected: any(/2h2\+o2->2h2o/, /ضرایب.{0,30}2.{0,20}1.{0,20}2/) },
  { id: 40, category: "chemistry", prompt: "جرم مولی آب با فرمول H₂O چند گرم بر مول است؟", expected: any(/(?<![0-9])18(?![0-9])\s*(?:g\/mol|گرم بر مول)/, /جرم مولی.{0,30}18/) },
  { id: 41, category: "chemistry", prompt: "در یک مولکول دی‌اکسیدکربن CO₂ مجموعاً چند اتم وجود دارد؟", expected: any(/(?<![0-9])3(?![0-9])\s*اتم/, /سه\s*اتم/) },
  { id: 42, category: "chemistry", prompt: "محلول با pH برابر ۳ اسیدی است یا بازی؟", expected: any(/اسیدی/) },
  { id: 43, category: "chemistry", prompt: "پیوند بین سدیم و کلر در NaCl از چه نوعی است؟", expected: any(/یونی/) },
  { id: 44, category: "chemistry", prompt: "یک مول ماده تقریباً چند ذره دارد؟", expected: any(/6[.,]?02[0-9]?.{0,20}10\s*\^?\s*23/, /6[.,]02[0-9]?e23/, /6[.,]02[0-9]?.{0,12}۲۳/) },
  { id: 45, category: "chemistry", prompt: "جرم دو مول گاز هیدروژن H₂ چند گرم است؟", expected: any(/(?<![0-9])4(?![0-9])\s*گرم/, /جرم.{0,25}4/) },
  { id: 46, category: "chemistry", prompt: "جرم نیم مول CO₂ چند گرم است؟", expected: any(/(?<![0-9])22(?![0-9])\s*گرم/, /جرم.{0,25}22/) },
  { id: 47, category: "chemistry", prompt: "عدد اکسایش آهن در Fe₂O₃ چیست؟", expected: any(/\+\s*3/, /سه\s*مثبت/, /اکسایش.{0,25}3/) },
  { id: 48, category: "chemistry", prompt: "در یک دوره از چپ به راست جدول تناوبی، شعاع اتمی عموماً چه تغییری می‌کند؟", expected: any(/کاهش/, /کمتر/, /کوچک.?تر/) },
  { id: 49, category: "chemistry", prompt: "ایزوتوپ‌های یک عنصر چه چیزی مشترک و چه چیزی متفاوت دارند؟", expected: all(/پروتون/, /نوترون/, /(?:یکسان|برابر)/, /متفاوت/) },
  { id: 50, category: "chemistry", prompt: "اتم اکسیژن در لایهٔ ظرفیت چند الکترون دارد؟", expected: any(/(?<![0-9])6(?![0-9])\s*الکترون/, /شش\s*الکترون/) },
  { id: 51, category: "chemistry", prompt: "NaOH اسید است یا باز؟", expected: any(/باز/, /قلیایی/) },
  { id: 52, category: "chemistry", prompt: "HCl در آب چه ماهیتی دارد؟", expected: any(/اسید/) },
  { id: 53, category: "chemistry", prompt: "pH=7 در دمای ۲۵ درجه معمولاً نشان‌دهندهٔ چه نوع محلولی است؟", expected: any(/خنثی/) },
  { id: 54, category: "chemistry", prompt: "در پیوند کووالانسی اتم‌ها چه چیزی را با هم به اشتراک می‌گذارند؟", expected: all(/اشتراک/, /الکترون/) },
  { id: 55, category: "chemistry", prompt: "بار الکتریکی الکترون مثبت است یا منفی؟", expected: any(/منفی/) },
  { id: 56, category: "chemistry", prompt: "بار الکتریکی پروتون مثبت است یا منفی؟", expected: any(/مثبت/) },
  { id: 57, category: "chemistry", prompt: "طبق معادلهٔ 2H₂ + O₂ → 2H₂O، از ۲ مول H₂ چند مول آب تولید می‌شود اگر اکسیژن کافی باشد؟", expected: any(/2\s*مول\s*آب/, /دو\s*مول\s*آب/, /2\s*mol\s*h2o/) },
];

function matches(answer, expected) {
  const text = normalize(answer);
  if (expected.any) return expected.any.some((pattern) => pattern.test(text));
  if (expected.all) return expected.all.every((pattern) => pattern.test(text));
  return false;
}

async function openChat() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const allowed = url.origin === target.origin || url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
    if (allowed) await route.continue(); else await route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error?.message || error)));
  const response = await page.goto(target.href, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!response || response.status() >= 400) throw new Error("App page did not load: " + (response?.status() ?? "no response"));
  await page.waitForFunction(
    () => Boolean(document.querySelector('nav[aria-label="بخش‌ها"]')) || [...document.querySelectorAll("button")].some((button) => button.innerText.includes("برای ادامه لمس کن")),
    null,
    { timeout: 30000 },
  );
  const welcome = page.locator("button").filter({ hasText: "برای ادامه لمس کن" });
  if (await welcome.count()) await welcome.first().click();
  await page.getByRole("navigation", { name: "بخش‌ها" }).waitFor({ state: "visible", timeout: 30000 });
  const composer = page.locator("textarea").first();
  await composer.waitFor({ state: "visible", timeout: 15000 });
  return { context, page, composer, errors };
}

async function ask(chat, prompt, previousCount) {
  await chat.composer.fill(prompt);
  await chat.page.getByRole("button", { name: "ارسال" }).click();
  await chat.page.waitForFunction(
    (count) => document.querySelectorAll("article").length >= count + 2,
    previousCount,
    { timeout: 18000 },
  );
  await chat.page.waitForFunction(() => !document.querySelector("textarea")?.disabled, null, { timeout: 18000 });
  return (await chat.page.locator("article").last().innerText()).trim();
}

const results = [];
let calls = 0;
try {
  for (const item of cases) {
    let chat;
    try {
      chat = await openChat();
      const answer = await ask(chat, item.prompt, 0);
      const pass = matches(answer, item.expected) && chat.errors.length === 0;
      results.push({ id: item.id, category: item.category, pass, answer: answer.slice(0, 500), error: chat.errors[0] || null });
      console.log((pass ? "PASS" : "FAIL") + " #" + item.id + " " + item.category + (pass ? "" : " — " + answer.slice(0, 180)));
    } catch (error) {
      results.push({ id: item.id, category: item.category, pass: false, answer: "", error: String(error?.message || error) });
      console.log("FAIL #" + item.id + " " + item.category + " — " + String(error?.message || error));
    } finally {
      if (chat?.context) await chat.context.close();
    }
    calls++;
    await delay(4000);
  }

  const contextChat = await openChat();
  const contextCases = [
    { id: 58, prompt: "معادلهٔ ۳x+۲=۱۱ را حل کن؛ x چند است؟", expected: /x\s*=\s*3|x\s*برابر\s*3/ },
    { id: 59, prompt: "اگر فقط عدد سمت راست معادلهٔ قبلی را از ۱۱ به ۲۰ تغییر بدهیم، x چند می‌شود؟", expected: /x\s*=\s*6|x\s*برابر\s*6/ },
    { id: 60, prompt: "موضوع را عوض کنیم: مریخ چند قمر طبیعی دارد؟", expected: /(?<![0-9])2(?![0-9])\s*قمر|دو\s*قمر/ },
    { id: 61, prompt: "برگردیم به معادلهٔ اول؛ مقدار x چه بود؟", expected: /x\s*=\s*3|x\s*برابر\s*3/ },
  ];
  let count = 0;
  for (const item of contextCases) {
    try {
      const answer = await ask(contextChat, item.prompt, count * 2);
      const pass = item.expected.test(normalize(answer)) && contextChat.errors.length === 0;
      results.push({ id: item.id, category: "context", pass, answer: answer.slice(0, 500), error: contextChat.errors[0] || null });
      console.log((pass ? "PASS" : "FAIL") + " #" + item.id + " context" + (pass ? "" : " — " + answer.slice(0, 180)));
    } catch (error) {
      results.push({ id: item.id, category: "context", pass: false, answer: "", error: String(error?.message || error) });
      console.log("FAIL #" + item.id + " context — " + String(error?.message || error));
    }
    count++;
    calls++;
    await delay(4000);
  }
  await contextChat.context.close();

  const byCategory = {};
  for (const item of results) {
    byCategory[item.category] ||= { total: 0, passed: 0 };
    byCategory[item.category].total++;
    if (item.pass) byCategory[item.category].passed++;
  }
  const passed = results.filter((item) => item.pass).length;
  const summary = { target: target.origin, total: results.length, passed, failed: results.length - passed, accuracy: Number((passed / results.length).toFixed(4)), byCategory, calls, results };
  console.log("POUYA_SCIENCE_EVAL_REPORT=" + JSON.stringify(summary));
  if (results.length !== 61 || passed / results.length < 0.85 || byCategory.context.passed !== 4) process.exitCode = 1;
} catch (error) {
  console.error("Science evaluation runner failed:", String(error?.message || error));
  process.exitCode = 1;
} finally {
  await browser.close();
}
