import { eq } from "drizzle-orm";
import { messages, nutritionLabels } from "@/db/schema";
import { getConversationForUser } from "@/lib/conversations";
import { getDb } from "@/lib/db";

export async function getConversationData(id: string) {
  const conversation = await getConversationForUser(id);

  if (!conversation) {
    return null;
  }

  const db = getDb();

  const [messageRows, labelRows] = await Promise.all([
    db
      .select({
        id: messages.id,
        role: messages.role,
        content: messages.content,
        imageUrl: messages.imageUrl,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(messages.createdAt),
    db
      .select()
      .from(nutritionLabels)
      .where(eq(nutritionLabels.conversationId, id))
      .limit(1),
  ]);

  return {
    conversation: {
      id: conversation.id,
      title: conversation.title,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
    },
    messages: messageRows.map((message) => ({
      ...message,
      createdAt: message.createdAt.toISOString(),
    })),
    nutritionLabel: labelRows[0] ?? null,
  };
}
