import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const runtime = readFileSync(new URL("../public/tinyasr/index.html", import.meta.url), "utf8");
const voiceCall = readFileSync(new URL("../src/components/pouya-voice-call.tsx", import.meta.url), "utf8");
const core = readFileSync(new URL("../src/components/pouya-main-core.tsx", import.meta.url), "utf8");
const ai = readFileSync(new URL("../src/lib/ai.ts", import.meta.url), "utf8");
const reasoning = readFileSync(new URL("../src/lib/academic-reasoning.ts", import.meta.url), "utf8");

test("Pouya voice call loads the local TinyASR bridge and grants microphone access", () => {
  assert.match(voiceCall, /src="\/tinyasr\/index\.html"/);
  assert.match(voiceCall, /allow="microphone"/);
  assert.match(voiceCall, /pouya-tinyasr-transcript/);
});

test("TinyASR runtime pins Persian and uses upstream WebAssembly/model assets", () => {
  assert.match(runtime, /fa\.tzf/);
  assert.match(runtime, /raw\.githubusercontent\.com\/dkaraush\/tinyasr/);
  assert.match(runtime, /get\(name \+ "-relaxed\.wasm"\)/);
  assert.match(runtime, /pouya-tinyasr-control/);
});

test("voice-call listening uses TinyASR controls, not browser SpeechRecognition", () => {
  const start = core.slice(core.indexOf("function startCallListen()"), core.indexOf("async function sendVoice"));
  assert.match(start, /pouya-tinyasr-control/);
  assert.doesNotMatch(start, /getSpeechRecognition/);
});

test("TinyASR audio is locally processed and automatic turn endpointing is configured", () => {
  assert.match(runtime, /AudioWorklet/);
  assert.match(runtime, /1350/);
  assert.match(runtime, /pouya-tinyasr-transcript/);
});

test("ASR turns activate dedicated Persian speech interpretation rules", () => {
  assert.match(core, /voiceInput: true/);
  assert.match(ai, /voiceInput \? VOICE_TRANSCRIPT_RULES/);
  assert.match(reasoning, /واژه هم‌آوا/);
  assert.match(reasoning, /نام اشخاص و مکان‌ها، اصطلاحات علمی، عددها/);
});
