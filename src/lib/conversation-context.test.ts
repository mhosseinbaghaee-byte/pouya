import assert from "node:assert/strict";
import test from "node:test";
import { prepareConversationMessages, MAX_CONVERSATION_MESSAGES, MAX_PRIOR_MESSAGE_CHARS } from "./conversation-context.ts";

test("retains the first topic when a conversation changes topics and returns to it", () => {
  const messages = [
    { role: "user" as const, content: "شهرستان بابل چند شهر دارد؟" },
    { role: "assistant" as const, content: "پاسخ درباره شهرهای بابل" },
    { role: "user" as const, content: "چندتا شهر تابع داره؟" },
    { role: "assistant" as const, content: "پاسخ درباره شهرهای تابع" },
    { role: "user" as const, content: "کدومشون مرکز شهرستانه؟" },
    { role: "assistant" as const, content: "پاسخ درباره مرکز شهرستان" },
    { role: "user" as const, content: "کدومشون جمعیت بیشتری داره؟" },
    { role: "assistant" as const, content: "پاسخ درباره جمعیت" },
    { role: "user" as const, content: "حالا درباره مریخ بگو" },
    { role: "assistant" as const, content: "پاسخ درباره مریخ" },
    { role: "user" as const, content: "عکسشو نشونم بده" },
    { role: "assistant" as const, content: "تصویر مریخ" },
    { role: "user" as const, content: "برگردیم به بابل؛ چندتاشون ساحلی‌اند؟" },
  ];
  const prepared = prepareConversationMessages(messages);
  assert.equal(prepared.length, 13);
  assert.equal(prepared[0].content, "شهرستان بابل چند شهر دارد؟");
  assert.equal(prepared.at(-1)?.content, "برگردیم به بابل؛ چندتاشون ساحلی‌اند؟");
});

test("bounds older message size but never truncates the current user turn", () => {
  const current = "درخواست فعلی ".repeat(600);
  const prepared = prepareConversationMessages([
    { role: "user", content: "قدیمی ".repeat(1000) },
    { role: "assistant", content: "پاسخ قدیمی" },
    { role: "user", content: current },
  ]);
  assert.equal(prepared[0].content.length, MAX_PRIOR_MESSAGE_CHARS);
  assert.equal(prepared.at(-1)?.content, current);
});

test("never sends more than the persisted forty-message history window", () => {
  const messages = Array.from({ length: 47 }, (_, i) => ({
    role: i % 2 === 0 ? "user" as const : "assistant" as const,
    content: `message-${i}`,
  }));
  const prepared = prepareConversationMessages(messages);
  assert.equal(prepared.length, MAX_CONVERSATION_MESSAGES);
  assert.equal(prepared[0].content, "message-7");
  assert.equal(prepared.at(-1)?.content, "message-46");
});
