export function directEducationalAnswer(question: string): string | null {
  const normalized = question
    .toLowerCase()
    .replace(/\u200c/g, "")
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[؟?!،,؛:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const asksSolve = /(حل|چند است|پیدا|به دست|مرحله)/.test(normalized);
  const equation = normalized.match(/([+-]?\d+(?:\.\d+)?)\s*(?:\*|×)?\s*x\s*([+-])\s*(\d+(?:\.\d+)?)\s*=\s*([+-]?\d+(?:\.\d+)?)/);
  if (asksSolve && equation) {
    const coefficient = Number(equation[1]);
    const sign = equation[2];
    const constant = Number(equation[3]);
    const result = Number(equation[4]);
    if (Number.isFinite(coefficient) && coefficient !== 0 && Number.isFinite(constant) && Number.isFinite(result)) {
      const signedConstant = sign === "+" ? constant : -constant;
      const isolated = result - signedConstant;
      const answer = isolated / coefficient;
      const fmt = (n: number) => Number.isInteger(n) ? String(n) : String(Number(n.toFixed(6)));
      const op = sign === "+" ? "-" : "+";
      const expression = sign === "+" ? fmt(result) + " - " + fmt(constant) : fmt(result) + " + " + fmt(constant);
      return [
        "جواب: **x = " + fmt(answer) + "**",
        "",
        "حل مرحله‌به‌مرحله:",
        "۱. معادله را می‌نویسیم: " + fmt(coefficient) + "x " + sign + " " + fmt(constant) + " = " + fmt(result),
        "۲. عدد ثابت را به طرف دیگر می‌بریم: " + fmt(coefficient) + "x = " + expression + " = " + fmt(isolated),
        "۳. دو طرف را بر ضریب x تقسیم می‌کنیم: x = " + fmt(isolated) + " ÷ " + fmt(coefficient) + " = " + fmt(answer),
        "۴. بررسی: با جای‌گذاری x، دو طرف معادله برابر می‌شوند."
      ].join("\n");
    }
  }

  const asksDifference = /(تفاوت|فرق|مقایسه|چه فرقی)/.test(normalized);
  const asksSpeedVelocity =
    /تندی/.test(normalized) &&
    /سرعت/.test(normalized) &&
    asksDifference;

  if (!asksSpeedVelocity) return null;

  return [
    "تندی و سرعت هر دو به حرکت مربوط‌اند، اما یکسان نیستند:",
    "",
    "• **تندی** کمیتی نرده‌ای است؛ فقط مقدار حرکت را نشان می‌دهد و از تقسیم مسافت طی‌شده بر زمان به دست می‌آید.",
    "• **سرعت** کمیتی برداری است؛ علاوه بر مقدار، جهت حرکت را هم مشخص می‌کند و از تقسیم جابه‌جایی بر زمان به دست می‌آید.",
    "",
    "مثال: اگر یک دور کامل دور زمین ورزشگاه بدوی و به نقطه شروع برگردی، تندی متوسطت صفر نیست؛ اما سرعت متوسطت صفر است، چون جابه‌جایی کل صفر بوده است."
  ].join("\n");
}
