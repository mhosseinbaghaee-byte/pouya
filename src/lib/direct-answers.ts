export function directEducationalAnswer(question: string): string | null {
  const normalized = question
    .toLowerCase()
    .replace(/\u200c/g, "")
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[؟?!،,؛:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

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
