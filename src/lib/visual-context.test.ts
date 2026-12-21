import assert from "node:assert/strict";
import test from "node:test";
import { conversationTopicReply, visualQueryWithContext } from "./visual-context.ts";
import { looksVisual, queryFromPersian } from "./wiki-image.ts";
import { alignAnswerToDiagramQuestion, matchDiagram } from "./lesson-diagrams.ts";
import { matchDiagram } from "./lesson-diagrams.ts";

test("carries chemistry context into a structure follow-up", () => {
  const query = visualQueryWithContext("ساختارش رو نشون بده", ["پیوند یونی چیست؟"]);
  assert.match(query, /پیوند یونی/);
});

test("carries biology context through chained visual follow-ups", () => {
  const query = visualQueryWithContext("از نزدیک‌تر نشون بده", ["قلب چطور کار می‌کند؟", "شکلش رو نشون بده"]);
  assert.match(query, /قلب چطور کار میکند/);
});

test("carries math context into a graph follow-up", () => {
  const query = visualQueryWithContext("با نمودار توضیح بده", ["مشتق تابع چیست؟"]);
  assert.match(query, /مشتق تابع/);
});

test("keeps a substantive graph question as the subject of a later follow-up", () => {
  const query = visualQueryWithContext("شکلش رو نشون بده", ["نمودار مشتق چیست؟"]);
  assert.match(query, /نمودار مشتق چیست/);
});

test("keeps a substantive structure question as the subject of a later follow-up", () => {
  const query = visualQueryWithContext("از نزدیک‌تر نشون بده", ["ساختار قلب چیست؟"]);
  assert.match(query, /ساختار قلب چیست/);
});

test("does not carry context into a new explicit subject", () => {
  const query = visualQueryWithContext("ساختار DNA رو نشون بده", ["ساختار قلب چیست؟"]);
  assert.equal(query, "ساختار DNA رو نشون بده");
});

test("does not carry context into a new non-visual question", () => {
  const query = visualQueryWithContext("پایتخت فرانسه چیست؟", ["ایتالیا کجاست؟"]);
  assert.equal(query, "پایتخت فرانسه چیست؟");
});

test("maps carbon proton visual requests to a carbon-specific atom model", () => {
  assert.equal(queryFromPersian("تعداد پروتون در اتم کربن را نشان بده"), "carbon atom model showing six protons");
});


test("matches carbon atom requests to the carbon-specific diagram and its SVG asset", () => {
  const diagram = matchDiagram("اتم کربن چند پروتون دارد؟ ساختار اتم کربن را نشان بده");
  assert.equal(diagram?.id, "carbon-atom");
  assert.equal(diagram?.imageUrl, "/images/carbon-atom.svg");
});

test("keeps generic atom questions on the generic atom diagram", () => {
  assert.equal(matchDiagram("ساختار کلی اتم چیست؟")?.id, "atom-structure");
});


test("resolves Persian photo pronouns against the active subject", () => {
  const query = visualQueryWithContext("عکسشو نشونم بده", ["دانستنی علمی درباره اختاپوس", "اختاپوس چه شکلیه؟"]);
  assert.match(query, /اختاپوس/);
  assert.equal(queryFromPersian(query, true), "octopus");
});

test("resolves a chained photo follow-up after a brief acknowledgement", () => {
  const query = visualQueryWithContext("عکسشو نشونم بده", ["اختاپوس چه شکلیه؟", "اختاپوس دیگه"]);
  assert.match(query, /اختاپوس/);
  assert.equal(queryFromPersian(query, true), "octopus");
});

test("answers what the current conversation is about from the latest clear topic", () => {
  assert.equal(
    conversationTopicReply("الان داریم درمورد چی حرف می‌زنیم؟", ["دانستنی علمی درباره اختاپوس", "اختاپوس چه شکلیه؟"]),
    "الان داریم درباره «اختاپوس» صحبت می‌کنیم.",
  );
});

test("does not mistake an unrelated new subject for a continuation", () => {
  const query = visualQueryWithContext("عکسشو نشونم بده", ["اختاپوس چه شکلیه؟", "حالا درباره مریخ بگو"]);
  assert.match(query, /مریخ/);
  assert.doesNotMatch(query, /اختاپوس/);
});

test("recognizes colloquial photo requests and extracts the active octopus subject", () => {
  const request = "عکسشو نشونم بده";
  const query = visualQueryWithContext(request, ["اختاپوس چه شکلیه؟"]);
  assert.equal(looksVisual(request), true);
  assert.equal(queryFromPersian(query, true), "octopus");
});

test("extracts a newly active Mars subject from a photo follow-up", () => {
  const query = visualQueryWithContext("عکسشو نشونم بده", ["حالا درباره مریخ بگو"]);
  assert.equal(queryFromPersian(query, true), "Mars");
});

test("uses a reviewed octopus visual when the model returns a generic clarification", () => {
  const question = "اختاپوس چه شکلیه؟";
  const fallback = "درباره «اختاپوس چه شکلیه؟» بگو دقیقاً چه می‌خواهی: تعریف ساده، مثال روزمره، یا حل قدم‌به‌قدم — همان را باز می‌کنم.";
  assert.equal(matchDiagram(question)?.id, "octopus");
  assert.match(alignAnswerToDiagramQuestion(question, fallback), /هشت بازوی انعطاف‌پذیر/);
  assert.equal(matchDiagram(visualQueryWithContext("عکسشو نشونم بده", [question]) )?.id, "octopus");
});

test("uses a reviewed Mars visual and direct explanation when the model falls back", () => {
  const question = "حالا درباره مریخ بگو";
  const fallback = "درباره «حالا درباره مریخ بگو» بگو دقیقاً چه می‌خواهی: تعریف ساده، مثال روزمره، یا حل قدم‌به‌قدم — همان را باز می‌کنم.";
  assert.equal(matchDiagram(question)?.id, "mars");
  assert.match(alignAnswerToDiagramQuestion(question, fallback), /چهارمین سیاره منظومه شمسی/);
  assert.equal(matchDiagram(visualQueryWithContext("عکسشو نشونم بده", [question]))?.id, "mars");
});
