import assert from "node:assert/strict";
import test from "node:test";
import { directEducationalAnswer } from "./direct-answers.ts";

test("answers a clear speed-versus-velocity comparison without clarification", () => {
  const answer = directEducationalAnswer("تفاوت تندی و سرعت چیست؟");
  assert.ok(answer);
  assert.match(answer, /نرده‌ای/);
  assert.match(answer, /برداری/);
  assert.match(answer, /مسافت طی‌شده/);
  assert.match(answer, /جابه‌جایی/);
});

test("does not intercept unrelated questions", () => {
  assert.equal(directEducationalAnswer("قانون دوم نیوتن چیست؟"), null);
});
