import { desc, eq } from "drizzle-orm";
import { conversations } from "@/db/schema";
import { getDb } from "@/lib/db";
import { getCurrentUserId } from "@/lib/user";
import { Sidebar, type ConversationSummary } from "@/components/Sidebar";

async function loadConversations(): Promise<ConversationSummary[] | null> {
  try {
    const db = getDb();
    const userId = getCurrentUserId();

    return await db
      .select({
        id: conversations.id,
        title: conversations.title,
        updatedAt: conversations.updatedAt,
      })
      .from(conversations)
      .where(eq(conversations.userId, userId))
      .orderBy(desc(conversations.updatedAt));
  } catch (error) {
    console.error("SidebarWrapper", error);
    return null;
  }
}

function SidebarUnavailable() {
  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50">
      <div className="border-b border-zinc-200 p-4">
        <h1 className="text-sm font-semibold text-zinc-900">Food Chat</h1>
        <p className="mt-4 text-xs text-red-600">
          Database unavailable. Run{" "}
          <code className="rounded bg-zinc-200 px-1">docker compose up -d</code>
          , then migrate and seed.
        </p>
      </div>
    </aside>
  );
}

export async function SidebarWrapper() {
  const rows = await loadConversations();

  if (rows === null) {
    return <SidebarUnavailable />;
  }

  return <Sidebar initialConversations={rows} />;
}
