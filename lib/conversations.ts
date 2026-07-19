import { eq } from "drizzle-orm";
import { conversations } from "@/db/schema";
import { getDb } from "@/lib/db";
import { getCurrentUserId } from "@/lib/user";

export async function getConversationForUser(id: string) {
  const db = getDb();
  const userId = getCurrentUserId();

  const [conversation] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, id))
    .limit(1);

  if (!conversation || conversation.userId !== userId) {
    return null;
  }

  return conversation;
}
