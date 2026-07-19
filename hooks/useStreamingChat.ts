"use client";

import { useCallback, useState } from "react";

type UseStreamingChatOptions = {
  conversationId: string;
  onUserMessage: (content: string) => void;
  onAssistantStart: () => void;
  onAssistantToken: (content: string) => void;
  onAssistantComplete: (content: string) => void;
  onError: (message: string) => void;
};

export function useStreamingChat({
  conversationId,
  onUserMessage,
  onAssistantStart,
  onAssistantToken,
  onAssistantComplete,
  onError,
}: UseStreamingChatOptions) {
  const [isStreaming, setIsStreaming] = useState(false);

  const sendMessage = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed || isStreaming) {
        return;
      }

      onUserMessage(trimmed);
      setIsStreaming(true);
      onAssistantStart();

      try {
        const response = await fetch(
          `/api/conversations/${conversationId}/messages`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content: trimmed }),
          },
        );

        if (!response.ok) {
          const data = (await response.json()) as { error?: string };
          throw new Error(data.error ?? "Failed to send message");
        }

        if (!response.body) {
          throw new Error("No response stream");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let assistantText = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          assistantText += decoder.decode(value, { stream: true });
          onAssistantToken(assistantText);
        }

        onAssistantComplete(assistantText);
      } catch (error) {
        onError(
          error instanceof Error ? error.message : "Failed to send message",
        );
      } finally {
        setIsStreaming(false);
      }
    },
    [
      conversationId,
      isStreaming,
      onAssistantComplete,
      onAssistantStart,
      onAssistantToken,
      onError,
      onUserMessage,
    ],
  );

  return { sendMessage, isStreaming };
}
