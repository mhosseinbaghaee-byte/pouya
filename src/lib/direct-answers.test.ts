import assert from "node:assert/strict";
import test from "node:test";
import { directEducationalAnswer } from "./direct-answers.ts";

test("does not bypass the AI with a canned answer to a conceptual physics question", () => {
  assert.equal(directEducationalAnswer("تفاوت تندی و سرعت چیست؟"), null);
});

test("does not intercept unrelated questions", () => {
  assert.equal(directEducationalAnswer("قانون دوم نیوتن چیست؟"), null);
});


test("solves a clear linear equation with Persian digits step by step", () => {
  const answer = directEducationalAnswer("اگر ۳x + 5 = 20 باشد، x چند است؟ راه‌حل را مرحله‌به‌مرحله توضیح بده.");
  assert.ok(answer);
  assert.match(answer, /x = 5/);
  assert.match(answer, /3x = 20 - 5 = 15/);
  assert.match(answer, /بررسی/);
});

test("solves a linear equation with a negative constant", () => {
  const answer = directEducationalAnswer("حل کن: 4x - 3 = 9");
  assert.ok(answer);
  assert.match(answer, /x = 3/);
  assert.match(answer, /9 \+ 3 = 12/);
});
