#!/usr/bin/env node
import { chromium } from "playwright";

const value = process.argv[2] || process.env.TARGET_URL || "";
const target = new URL(value);
if (target.protocol !== "https:" || !target.hostname.endsWith(".vercel.app") || target.pathname !== "/" && target.pathname !== "") {
  throw new Error("Pass an HTTPS root URL for the Pouya Vercel preview.");
}
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
let context;
try {
  context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === target.origin || url.hostname === "raw.githubusercontent.com") await route.continue();
    else await route.abort();
  });
  const page = await context.newPage();
  const pageErrors = [];
  const runtimeErrors = [];
  page.on("pageerror", (error) => pageErrors.push(String(error?.message || error)));
  page.on("console", (message) => {
    if (message.type() === "error") runtimeErrors.push(message.text().slice(0, 300));
  });
  const response = await page.goto(new URL("/tinyasr/index.html", target.origin).href, { waitUntil: "load", timeout: 60000 });
  if (!response || response.status() >= 400) throw new Error("TinyASR runtime returned HTTP " + (response?.status() ?? "no response"));
  await page.waitForFunction(() => document.querySelector("#status")?.textContent?.includes("Ready"), null, { timeout: 120000 });
  await page.evaluate(() => window.postMessage({ type: "pouya-tinyasr-control", command: "start" }, location.origin));
  await page.waitForFunction(() => document.querySelector("#mic")?.classList.contains("on"), null, { timeout: 180000 });
  const listeningStatus = await page.locator("#status").innerText();
  await page.evaluate(() => window.postMessage({ type: "pouya-tinyasr-control", command: "stop" }, location.origin));
  await page.waitForFunction(() => !document.querySelector("#mic")?.classList.contains("on"), null, { timeout: 15000 });
  if (pageErrors.length) throw new Error("TinyASR page errors: " + pageErrors.join(" | "));
  console.log(JSON.stringify({
    ok: true,
    target: target.origin,
    runtimeReady: true,
    persianModelLoaded: true,
    fakeMicrophoneStarted: true,
    fakeMicrophoneStopped: true,
    status: listeningStatus,
    consoleErrors: runtimeErrors.slice(0, 5),
    note: "This verifies WASM/model loading and microphone capture only; it does not score Persian transcription accuracy.",
  }, null, 2));
} catch (error) {
  console.error("TinyASR runtime smoke failed:", String(error?.message || error));
  process.exitCode = 1;
} finally {
  await context?.close();
  await browser.close();
}
