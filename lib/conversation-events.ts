export const CONVERSATIONS_UPDATED_EVENT = "food-chat:conversations-updated";

export function notifyConversationsUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CONVERSATIONS_UPDATED_EVENT));
  }
}
