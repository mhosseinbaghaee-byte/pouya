#!/usr/bin/env node
import assert from "node:assert/strict";
import { chromium } from "playwright";

function targetUrl(value) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("TARGET_URL must be a valid HTTPS Vercel deployment URL.");
  }
  if (
    parsed.protocol !== "https:" ||
    !parsed.hostname.endsWith(".vercel.app") ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    (parsed.pathname !== "/" && parsed.pathname !== "")
  ) {
    throw new Error("Only an HTTPS root URL on a *.vercel.app deployment is allowed.");
  }
  return parsed;
}

const target = targetUrl(process.argv[2] || process.env.TARGET_URL || "");
const runConversation = process.env.POUYA_E2E_CONVERSATION === "1";
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const results = [];
let conversationResult = null;
let lastDiagnostics = null;

try {
  for (const viewport of [
    { name: "desktop", width: 1280, height: 800 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    page.on("pageerror", (error) => pageErrors.push(String(error?.message || error)));
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text().slice(0, 240));
    });

    // Keep the browser inside the selected deployment. Google Fonts are the
    // only external origins needed for the current shell; all other origins
    // are blocked to prevent redirects or third-party navigation.
    await context.route("**/*", async (route) => {
      const requestUrl = new URL(route.request().url());
      const allowed =
        requestUrl.origin === target.origin ||
        requestUrl.hostname === "fonts.googleapis.com" ||
        requestUrl.hostname === "fonts.gstatic.com";
      if (allowed) await route.continue();
      else await route.abort();
    });

    const response = await page.goto(target.href, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    assert.ok(response && response.status() < 400, `${viewport.name}: page returned HTTP ${response?.status() ?? "no response"}`);

    const welcome = page.locator("button").filter({ hasText: "برای ادامه لمس کن" });
    const nav = page.getByRole("navigation", { name: "بخش‌ها" });
    try {
      await page.waitForFunction(
        () =>
          Boolean(document.querySelector('nav[aria-label="بخش‌ها"]')) ||
          [...document.querySelectorAll("button")].some((button) =>
            button.innerText.includes("برای ادامه لمس کن"),
          ),
        null,
        { timeout: 30000 },
      );
    } catch {
      lastDiagnostics = await page.evaluate(() => ({
        title: document.title,
        bodyPrefix: (document.body?.innerText || "").replace(/\\s+/g, " ").slice(0, 400),
      }));
      lastDiagnostics.pageErrors = pageErrors.slice(0, 5);
      lastDiagnostics.consoleErrors = consoleErrors.slice(0, 5);
      throw new Error(`${viewport.name}: app shell did not hydrate: ${JSON.stringify(lastDiagnostics)}`);
    }
    if (await welcome.count()) await welcome.first().click();

    await nav.waitFor({ state: "visible", timeout: 30000 });
    for (const label of ["گفتگو", "زبان", "مربی‌ها", "آزمون", "مغز دوم", "حساب"]) {
      await nav.getByRole("button", { name: label }).waitFor({ state: "visible" });
    }

    const composer = page.locator("textarea").first();
    await composer.waitFor({ state: "visible", timeout: 15000 });
    await page.getByRole("button", { name: "ارسال" }).waitFor({ state: "visible" });

    const horizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    assert.equal(horizontalOverflow, false, `${viewport.name}: horizontal overflow detected`);
    assert.deepEqual(pageErrors, [], `${viewport.name}: uncaught browser errors detected`);

    results.push({
      viewport: viewport.name,
      httpStatus: response.status(),
      navigationTabs: 6,
      composerVisible: true,
      horizontalOverflow,
      uncaughtPageErrors: pageErrors.length,
    });

    if (viewport.name === "desktop") {
      if (runConversation) {
        const prompts = [
          "شهرستان بابل چند شهر دارد؟",
          "کدومشون مرکز شهرستانه؟",
          "حالا درباره مریخ بگو",
          "برگردیم به بابل؛ چندتاشون ساحلی‌اند؟",
        ];
        const articleCount = () => page.locator("article").count();

        for (let index = 0; index < prompts.length; index += 1) {
          const expectedArticles = (index + 1) * 2;
          await composer.fill(prompts[index]);
          await page.getByRole("button", { name: "ارسال" }).click();
          await page.waitForFunction(
            (count) => document.querySelectorAll("article").length >= count,
            expectedArticles,
            { timeout: 150000 },
          );
          await page.waitForFunction(
            () => !document.querySelector("textarea")?.disabled,
            null,
            { timeout: 150000 },
          );
          assert.ok((await articleCount()) >= expectedArticles, `conversation turn ${index + 1} did not complete`);
        }

        const finalReply = (await page.locator("article").last().innerText()).trim();
        assert.ok(finalReply.length >= 20, "final continuity reply is unexpectedly short");
        assert.match(finalReply, /ساحلی|دریا|خزر|کاسپین/i, "final reply did not retain the coastal question");
        assert.match(finalReply, /بابل|بابلسر|فریدونکنار|محمودآباد/i, "final reply did not return to the Babol context");
        assert.deepEqual(pageErrors, [], "uncaught browser errors appeared during the live conversation");
        conversationResult = { turns: prompts.length, contextSwitchAndReturn: "passed" };
      }
    }

    await context.close();
  }

  console.log(JSON.stringify({
    ok: true,
    target: target.origin,
    uiSmoke: results,
    liveConversation: conversationResult ?? "not run (no AI requests sent)",
  }, null, 2));
} catch (error) {
  console.error(JSON.stringify({
    ok: false,
    target: target.origin,
    completedViewports: results,
    liveConversation: conversationResult,
    error: String(error?.message || error),
    diagnostics: lastDiagnostics,
  }, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
}
