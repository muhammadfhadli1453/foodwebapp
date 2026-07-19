import { notFound } from "next/navigation";
import { ChatView } from "@/components/ChatView";
import { getConversationData } from "@/lib/conversation-data";

type ChatPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ChatPage({ params }: ChatPageProps) {
  const { id } = await params;
  const data = await getConversationData(id);

  if (!data) {
    notFound();
  }

  return <ChatView key={id} conversationId={id} initialData={data} />;
}
