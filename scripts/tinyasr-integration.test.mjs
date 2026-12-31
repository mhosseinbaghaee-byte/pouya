import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const runtime = readFileSync(new URL("../public/tinyasr/index.html", import.meta.url), "utf8");
const voiceCall = readFileSync(new URL("../src/components/pouya-voice-call.tsx", import.meta.url), "utf8");
const core = readFileSync(new URL("../src/components/pouya-main-core.tsx", import.meta.url), "utf8");
const ai = readFileSync(new URL("../src/lib/ai.ts", import.meta.url), "utf8");
const reasoning = readFileSync(new URL("../src/lib/academic-reasoning.ts", import.meta.url), "utf8");

test("Shared TinyASR host loads the local runtime and grants microphone access for chat and voice call", () => {
  assert.match(voiceCall, /src="\/tinyasr\/index\.html"/);
  assert.match(voiceCall, /allow="microphone; autoplay"/);
  assert.match(voiceCall, /pouya-tinyasr-transcript/);
});

test("TinyASR runtime pins Persian and uses upstream WebAssembly/model assets", () => {
  assert.match(runtime, /fa\.tzf/);
  assert.match(runtime, /new URL\("\.\/assets\/", location\.href\)/);
  assert.doesNotMatch(runtime, /raw\.githubusercontent\.com\/dkaraush\/tinyasr/);
  assert.match(runtime, /get\(name \+ "-relaxed\.wasm"\)/);
  assert.match(runtime, /pouya-tinyasr-control/);
  assert.match(runtime, /worker\.onerror = event/);
  assert.match(runtime, /pouya-tinyasr-error/);
  assert.match(runtime, /pending\.fail\(err\)/);
});

test("chat and live microphone use TinyASR controls and place recognized speech into the draft", () => {
  assert.match(core, /setDraft\(\(current\) => current\.trim\(\) \? `\$\{current\.trim\(\)\} \$\{content\}` : content\)/);
  assert.doesNotMatch(core, /void send\(content, targetMode/);
  assert.match(core, /voiceDraftRef\.current = false;[\s\S]*voiceInput/);
  assert.match(core, /PouyaTinyAsrHost[\s\S]*onTranscript=\{handleTinyAsrTranscript\}/);
  assert.match(voiceCall, /pendingCommandRef\.current = command/);
  assert.match(voiceCall, /contentDocument\?\.readyState === "complete"/);
  assert.match(core, /onError=\{\(\) =>/);
  assert.match(core, /function toggleMic\([\s\S]*pouya-tinyasr-control[\s\S]*command: "start"/);
  assert.match(core, /send\(t, mode === "lesson" \|\| mode === "daily" \? mode : "chat", undefined, att, undefined, voiceInput\)/);
  assert.match(core, /voiceInput,/);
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
