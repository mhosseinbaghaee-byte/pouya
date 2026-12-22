export type ConversationMessage = {
  role: "user" | "assistant";
  content: string;
};

/**
 * Keep the app's complete persisted chat window available to the model.
 * Older turns are bounded to control prompt size; the current turn stays intact.
 */
export const MAX_CONVERSATION_MESSAGES = 40;
export const MAX_PRIOR_MESSAGE_CHARS = 2500;

export function prepareConversationMessages(messages: ConversationMessage[]): ConversationMessage[] {
  const window = messages.slice(-MAX_CONVERSATION_MESSAGES);
  return window.map((message, index) => ({
    role: message.role,
    content: index === window.length - 1
      ? message.content
      : message.content.slice(0, MAX_PRIOR_MESSAGE_CHARS),
  }));
}
