"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Composer } from "@/components/Composer";
import { NutritionLabel, type NutritionLabelData } from "@/components/NutritionLabel";
import { UploadDropzone } from "@/components/UploadDropzone";
import { notifyConversationsUpdated } from "@/lib/conversation-events";
import { useStreamingChat } from "@/hooks/useStreamingChat";

type Message = {
  id: string;
  role: string;
  content: string;
  imageUrl: string | null;
  createdAt: string;
};

type ConversationData = {
  messages: Message[];
  nutritionLabel: (NutritionLabelData & { id: string }) | null;
};

type ChatViewProps = {
  conversationId: string;
  initialData: ConversationData;
};

export function ChatView({ conversationId, initialData }: ChatViewProps) {
  const router = useRouter();
  const [nutritionLabel, setNutritionLabel] = useState<NutritionLabelData | null>(
    initialData.nutritionLabel,
  );
  const [messages, setMessages] = useState<Message[]>(initialData.messages);
  const [error, setError] = useState<string | null>(null);
  const [streamingAssistantId, setStreamingAssistantId] = useState<string | null>(
    null,
  );
  const streamingAssistantIdRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const reloadConversation = useCallback(async () => {
    try {
      const response = await fetch(`/api/conversations/${conversationId}`);
      if (!response.ok) {
        throw new Error("Failed to load conversation");
      }

      const data = (await response.json()) as ConversationData;
      setMessages(data.messages);
      setNutritionLabel(data.nutritionLabel);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load conversation",
      );
    }
  }, [conversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: streamingAssistantId ? "smooth" : "auto",
    });
  }, [messages, streamingAssistantId]);

  const { sendMessage, isStreaming } = useStreamingChat({
    conversationId,
    onUserMessage: (content) => {
      setMessages((current) => [
        ...current,
        {
          id: `local-user-${Date.now()}`,
          role: "user",
          content,
          imageUrl: null,
          createdAt: new Date().toISOString(),
        },
      ]);
    },
    onAssistantStart: () => {
      const id = `local-assistant-${Date.now()}`;
      streamingAssistantIdRef.current = id;
      setStreamingAssistantId(id);
      setMessages((current) => [
        ...current,
        {
          id,
          role: "assistant",
          content: "",
          imageUrl: null,
          createdAt: new Date().toISOString(),
        },
      ]);
    },
    onAssistantToken: (content) => {
      const id = streamingAssistantIdRef.current;
      setMessages((current) =>
        current.map((message) =>
          message.id === id ? { ...message, content } : message,
        ),
      );
    },
    onAssistantComplete: () => {
      streamingAssistantIdRef.current = null;
      setStreamingAssistantId(null);
      void reloadConversation();
      notifyConversationsUpdated();
      router.refresh();
    },
    onError: (message) => {
      setError(message);
      streamingAssistantIdRef.current = null;
      setStreamingAssistantId(null);
    },
  });

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-zinc-200 px-6 py-4">
        <h2 className="text-lg font-semibold text-zinc-900">
          {nutritionLabel ? nutritionLabel.foodName : "New conversation"}
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          {nutritionLabel
            ? "AI-estimated nutrition facts for your photo"
            : "Upload a photo of your food to get started."}
        </p>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex flex-1 flex-col items-center overflow-y-auto p-8">
          {!nutritionLabel ? (
            <>
              <UploadDropzone
                conversationId={conversationId}
                onUploadComplete={(data) => {
                  setNutritionLabel(data.nutritionLabel);
                  setMessages([
                    {
                      id: data.userMessage.id,
                      role: data.userMessage.role,
                      content: data.userMessage.content,
                      imageUrl: data.imageUrl,
                      createdAt: new Date().toISOString(),
                    },
                    {
                      id: data.summaryMessage.id,
                      role: data.summaryMessage.role,
                      content: data.summaryMessage.content,
                      imageUrl: null,
                      createdAt: new Date().toISOString(),
                    },
                  ]);
                  notifyConversationsUpdated();
                  router.refresh();
                  void reloadConversation();
                }}
              />
              <p className="mt-6 max-w-md text-center text-xs text-zinc-500">
                Nutrition values are AI-estimated from your photo and are not
                lab-verified.
              </p>
            </>
          ) : (
            <div className="flex w-full max-w-3xl flex-col gap-8 pb-4">
              <div className="flex flex-col items-center gap-3">
                <NutritionLabel label={nutritionLabel} />
                <p className="max-w-xs text-center text-xs text-zinc-500">
                  Nutrition values are AI-estimated from your photo and are not
                  lab-verified.
                </p>
              </div>

              {error && (
                <p className="text-center text-sm text-red-600">{error}</p>
              )}

              <div className="space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`rounded-xl px-4 py-3 text-sm ${
                      message.role === "assistant"
                        ? "bg-zinc-100 text-zinc-800"
                        : "ml-auto max-w-[85%] bg-zinc-900 text-white"
                    }`}
                  >
                    {message.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={message.imageUrl}
                        alt="Uploaded food"
                        className="mb-3 max-h-48 rounded-lg object-cover"
                      />
                    )}
                    <p className="whitespace-pre-wrap">
                      {message.content ||
                        (message.id === streamingAssistantId ? "..." : "")}
                    </p>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            </div>
          )}
        </div>

        {nutritionLabel && (
          <Composer
            onSend={(content) => void sendMessage(content)}
            disabled={isStreaming}
          />
        )}
      </div>
    </div>
  );
}
