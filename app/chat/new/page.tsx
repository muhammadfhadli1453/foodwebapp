import { redirect } from "next/navigation";
import { conversations } from "@/db/schema";
import { getDb } from "@/lib/db";
import { getCurrentUserId } from "@/lib/user";

export default async function NewChatPage() {
  const db = getDb();
  const userId = getCurrentUserId();

  const [conversation] = await db
    .insert(conversations)
    .values({ userId })
    .returning({ id: conversations.id });

  redirect(`/chat/${conversation.id}`);
}
