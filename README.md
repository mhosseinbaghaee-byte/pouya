# پویا (Pouya)

اپ آموزشی فارسی‌محور با شخصیت انیمیشنی **پویا** — مربی زنده دانش و زبان برای دانش‌آموزان ایران.

**اولویت محصول:** موبایل / اسمارت‌فون  
**دیپلوی فعلی:** [prairie-pine-drift-earth.vercel.app](https://prairie-pine-drift-earth.vercel.app/)

> اسناد داخلی تیم: [`docs/TEAM-HANDOFF.md`](./docs/TEAM-HANDOFF.md) · نقش‌ها: [`docs/phase-a-roles.md`](./docs/phase-a-roles.md)  
> ریپو را بدون تصمیم عمدی Public نکنید. **هرگز کلید API را در README یا کد نگذارید.**

---

## امکانات

| بخش | توضیح |
|-----|--------|
| **گفتگو** | چت متنی، پیوست عکس/جزوه، تاریخچه محلی |
| **زبان** | تمرین مکالمه |
| **مربی‌ها** | انتخاب دستیار / شروع درس |
| **آزمون** | کوییز محلی |
| **مغز دوم** | یادداشت‌ها (Vault) |
| **حساب** | پروفایل / اسکلت نقش مربی–دانش‌آموز |
| **مکالمه صوتی** | ورودی گفتار فارسی با TinyASR محلی + قواعد تفسیر گفتار محاوره‌ای؛ خروجی صوتی از مسیر TTS فعلی |
| **تصویر** | بانک شکل درسی + جستجوی ویکی‌مدیا (فقط محتوای جنسی فیلتر) |

**صدا در چت عادی خاموش است** (نه TTS سرور، نه صدای مرورگر).

**ورودی صوتی مکالمه:** TinyASR فارسی در مرورگر و روی دستگاه اجرا می‌شود؛ مدل فشرده حدود ۳۶ مگابایت است. فایل مدل و وابستگی‌های WASM در مخزن پویا نگهداری و از دامنه خود پویا ارائه می‌شوند؛ مرورگر برای دریافت آن‌ها به GitHub Raw وابسته نیست. صوت خام برای تشخیص به سرور پویا ارسال نمی‌شود. TTS خروجی جداست و در این مرحله تغییری نکرده است. جزئیات و محدودیت‌های تست در [`docs/TINYASR-INTEGRATION.md`](./docs/TINYASR-INTEGRATION.md).

## مجوز و منابع TinyASR

- کد TinyASR و مدل فارسی از [مخزن رسمی dkaraush/tinyasr](https://github.com/dkaraush/tinyasr) استفاده می‌کنند و تحت **Apache License 2.0** هستند. متن کامل مجوز در [`public/tinyasr/UPSTREAM-LICENSE.txt`](./public/tinyasr/UPSTREAM-LICENSE.txt) نگهداری می‌شود.
- مدل تشخیص گفتار فارسی: [`fa.tzf.gz`](./public/tinyasr/assets/fa.tzf.gz)، نسخه فشرده حدود ۳۵٫۸ مگابایت.
- وابستگی تشخیص سکوت Silero VAD متعلق به Silero Team و تحت **MIT License** است؛ متن مجوز در [`public/tinyasr/SILERO-VAD-LICENSE.txt`](./public/tinyasr/SILERO-VAD-LICENSE.txt) درج شده است.
- فایل‌های مدل و WebAssembly در [`public/tinyasr/assets/`](./public/tinyasr/assets/) قرار می‌گیرند و از همان دامنه پویا به مرورگر تحویل داده می‌شوند.
- فایل‌های upstream در یک revision مشخص pin شده‌اند؛ گردش‌کار [`vendor-tinyasr-assets.yml`](./.github/workflows/vendor-tinyasr-assets.yml) اندازه فایل‌ها را کنترل و نسخه‌های مورد استفاده را در مخزن پویا ثبت می‌کند.
- TinyASR در README upstream اعلام می‌کند که آموزش مدل‌ها عمدتاً بر پایه مجموعه‌داده YODAS v3 با مجوز **CC BY 3.0** انجام شده است؛ جزئیات انتساب منابع داده در کارت مجموعه‌داده upstream آمده است.

---

## معماری جواب (هوش + بانک)

```
سؤال کاربر
    │
    ├─۱─ مغز محلی (pouya-brain)       → فقط در حافظه همان نمونه سرور
    ├─۲─ بانک ثابت (bank-first)       → سلام و تأییدهای کوتاه
    ├─۳─ Gemini                       → فهم و پاسخ هوشمند
    ├─۴─ ارائه‌دهنده اختیاری          → فقط اگر صریحاً تنظیم شده باشد
    └─۵─ پاسخ محلی (library-reply)    → مسیر جایگزین بدون API
         │
         └─ تصویر: بانک شکل → ویکی‌مدیا اینترنت
              └─ جواب خوب مدل در مغز ذخیره می‌شود (دفعه بعد رایگان‌تر)
```

---

## پشته فنی

| بخش | فناوری |
|-----|--------|
| فریم‌ورک | TanStack Start (React 19 + Vite) |
| استایل | Tailwind CSS v4 |
| UI | Radix UI + lucide-react |
| AI | `src/lib/ai.ts` — Gemini Helium (اولویت اول) → مدل‌های جایگزین Gemini → لیارا → محلی |
| تصویر | `src/lib/wiki-image.ts` + `src/lib/lesson-diagrams.ts` |
| دیپلوی | Vercel |

---

## ساختار مهم کد

```
src/
  components/
    pouya-main-core.tsx   # هسته UI، تب‌ها، چت، مکالمه صوتی
    pouya-panes.tsx       # Chat / Live / Quiz / Vault
    rich-text.tsx         # رندر متن، نمودار، زوم تصویر
    pouya-voice-call.tsx  # باکس مکالمه صوتی
  lib/
    ai.ts                 # askPouya / speakPouya / makeQuiz
    pouya-brain.ts        # حافظه یادگیرنده (server warm)
    bank-first.ts         # بانک ثابت کوتاه
    wiki-image.ts         # جستجوی تصویر اینترنت
    lesson-diagrams.ts    # بانک شکل درسی
    library-*.ts          # پاسخ/داده محلی
    chat-history.ts       # تاریخچه چت (localStorage)
    learning-memory.ts    # حافظه یادگیری کاربر (کلاینت)
  routes/
    index.tsx             # ورود به اپ
docs/
  TEAM-HANDOFF.md
  phase-a-roles.md
```

---

## متغیرهای محیطی (Vercel)

| کلید | نقش |
|------|-----|
| `GEMINI_API_KEY` | Gemini (اولویت اول چت) |
| `GEMINI_MODELS` | اختیاری — فهرست مدل‌های جایگزین؛ `gemini-helium` همیشه اول امتحان می‌شود |
| `AI_PROVIDER_ORDER` | اگر فقط کلید رایگان گوگل داری: `gemini` |
| `OPENAI_API_KEY` | کلید لیارا / OpenAI-compatible |
| `OPENAI_BASE_URL` | آدرس API لیارا |
| `OPENAI_MODEL` | مدل لیارا (مثلاً `gpt-4o-mini`) |
| `OPENAI_TTS_KEY` | کلید TTS (مکالمه صوتی) |
| `OPENAI_TTS_BASE_URL` | اختیاری — آدرس API مستقل برای TTS؛ در صورت نبود از `OPENAI_BASE_URL` یا `LIARA_BASE_URL` استفاده می‌شود |
| `OPENAI_TTS_MODEL` / `OPENAI_TTS_VOICE` | اختیاری — پیش‌فرض `tts-1` / `echo` |
| `DATABASE_URL` | برای حافظه مشترک و نشست‌های پایدار؛ در Vercel باید به DB پایدار مثل Neon وصل شود |
| `GROK_AUTH_CLIENT_ID` / `GROK_AUTH_CLIENT_SECRET` | اعتبارنامه OAuth اختصاصی برنامه؛ بدون آن ورود OAuth فعال نمی‌شود |
| `BETTER_AUTH_URL` | آدرس پایه احراز هویت در محیط Production |

کلیدها فقط در پنل Vercel (یا `.env` محلی غیرکامیت).

**مهم برای Vercel:** اگر `DATABASE_URL` تنظیم نشده باشد، PGLite عمداً در محیط سرورلس اجرا نمی‌شود؛ حافظه مشترک و نشست‌های ورود غیرفعال می‌مانند تا خطای فایل موقت یا نشست ناپایدار ایجاد نشود. برای فعال‌شدن این دو بخش، ابتدا DB پایدار و سپس اعتبارنامه OAuth اختصاصی را تنظیم کن.

---

## اجرا محلی

```bash
npm install
npm run dev
```

اسکریپت‌های مفید: `build` · `typecheck` · `preview`

---

## اصول محصول (خلاصه)

1. **هوشمند باشد** — سؤال بچه را بفهمد؛ مثل ربات کلمات کلیدی نباشد.
2. **مقرون‌به‌صرفه** — Gemini اول؛ بانک/مغز برای تکرار؛ TTS فقط در مکالمه صوتی.
3. **تصویر باز** — هر موضوع دیدنی از اینترنت (ویکی)؛ فقط جنسی فیلتر.
4. **موبایل اول** — UI برای گوشی.
5. **تمیزکاری** — مسیر جواب واحد؛ از لایه‌های متضاد پرهیز شود.

---

## وضعیت و بدهی فنی

- حساب مربی/دانش‌آموز: معماری در `docs/phase-a-roles.md` — پیاده‌سازی کامل بعداً
- مغز یادگیرنده: حافظه محلی هر نمونه؛ حافظه مشترک فقط با `DATABASE_URL` پایدار
- Auth / DB: بدون DB پایدار، ورود و نشست‌های Production عمداً fail-closed هستند

جزئیات برای اعضای تیم: **`docs/TEAM-HANDOFF.md`**
