"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CONVERSATIONS_UPDATED_EVENT } from "@/lib/conversation-events";

export type ConversationSummary = {
  id: string;
  title: string | null;
  updatedAt: Date | string;
};

type SidebarProps = {
  initialConversations: ConversationSummary[];
};

export function Sidebar({ initialConversations }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [conversations, setConversations] =
    useState<ConversationSummary[]>(initialConversations);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function refreshConversations() {
      setError(null);

      try {
        const response = await fetch("/api/conversations");
        if (!response.ok) {
          throw new Error("Failed to load conversations");
        }

        const data = (await response.json()) as {
          conversations: ConversationSummary[];
        };
        setConversations(data.conversations);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load conversations",
        );
      }
    }

    function handleUpdate() {
      void refreshConversations();
    }

    window.addEventListener(CONVERSATIONS_UPDATED_EVENT, handleUpdate);
    return () => {
      window.removeEventListener(CONVERSATIONS_UPDATED_EVENT, handleUpdate);
    };
  }, []);

  useEffect(() => {
    window.dispatchEvent(new Event(CONVERSATIONS_UPDATED_EVENT));
  }, [pathname]);

  async function handleDelete(id: string) {
    if (!confirm("Delete this conversation?")) {
      return;
    }

    const response = await fetch(`/api/conversations/${id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      alert("Failed to delete conversation");
      return;
    }

    window.dispatchEvent(new Event(CONVERSATIONS_UPDATED_EVENT));

    if (pathname === `/chat/${id}`) {
      router.push("/chat/new");
    }
  }

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50">
      <div className="border-b border-zinc-200 p-4">
        <h1 className="text-sm font-semibold text-zinc-900">Food Chat</h1>
        <p className="mt-1 text-xs text-zinc-500">
          Upload food photos and chat about nutrition
        </p>
        <Link
          href="/chat/new"
          className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-zinc-700"
        >
          New chat
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {error && (
          <p className="px-2 py-3 text-sm text-red-600">{error}</p>
        )}

        {conversations.length === 0 && (
          <p className="px-2 py-3 text-sm text-zinc-500">
            No conversations yet. Start a new chat.
          </p>
        )}

        <ul className="space-y-1">
          {conversations.map((conversation) => {
            const href = `/chat/${conversation.id}`;
            const isActive = pathname === href;
            const label = conversation.title ?? "New chat";

            return (
              <li key={conversation.id}>
                <div
                  className={`group flex items-center gap-2 rounded-lg px-2 py-2 ${
                    isActive ? "bg-zinc-200" : "hover:bg-zinc-100"
                  }`}
                >
                  <Link
                    href={href}
                    className="min-w-0 flex-1 truncate text-sm text-zinc-800"
                    title={label}
                  >
                    {label}
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleDelete(conversation.id)}
                    className="hidden rounded px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-200 hover:text-red-600 group-hover:inline"
                    aria-label={`Delete ${label}`}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
