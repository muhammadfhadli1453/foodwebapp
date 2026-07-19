import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { conversations, messages, nutritionLabels } from "@/db/schema";
import {
  generateConversationTitle,
  streamChatReply,
} from "@/lib/claude";
import { getConversationForUser } from "@/lib/conversations";
import { getDb } from "@/lib/db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const conversation = await getConversationForUser(id);

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    const body = (await request.json()) as { content?: string };
    const content = body.content?.trim();

    if (!content) {
      return NextResponse.json(
        { error: "Message content is required" },
        { status: 400 },
      );
    }

    const db = getDb();

    const [label] = await db
      .select()
      .from(nutritionLabels)
      .where(eq(nutritionLabels.conversationId, id))
      .limit(1);

    if (!label) {
      return NextResponse.json(
        { error: "Upload a food photo before chatting" },
        { status: 400 },
      );
    }

    const history = await db
      .select({
        role: messages.role,
        content: messages.content,
        imageUrl: messages.imageUrl,
      })
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(messages.createdAt);

    const imageUrl =
      history.find((message) => message.imageUrl)?.imageUrl ?? null;

    const stream = await streamChatReply({
      label,
      history,
      userContent: content,
      imageUrl,
    });

    const readable = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        try {
          for await (const event of stream) {
            if (
              event.type === "content_block_delta" &&
              event.delta.type === "text_delta"
            ) {
              controller.enqueue(encoder.encode(event.delta.text));
            }
          }

          const finalMessage = await stream.finalMessage();
          const assistantContent = finalMessage.content
            .filter((block) => block.type === "text")
            .map((block) => block.text)
            .join("");

          await db.insert(messages).values([
            {
              conversationId: id,
              role: "user",
              content,
            },
            {
              conversationId: id,
              role: "assistant",
              content: assistantContent,
            },
          ]);

          await db
            .update(conversations)
            .set({ updatedAt: new Date() })
            .where(eq(conversations.id, id));

          if (!conversation.title) {
            void generateConversationTitle({
              foodName: label.foodName,
              firstUserMessage: content,
            })
              .then(async (title) => {
                if (!title) return;
                await db
                  .update(conversations)
                  .set({ title, updatedAt: new Date() })
                  .where(eq(conversations.id, id));
              })
              .catch((error) => {
                console.error("Title generation failed", error);
              });
          }

          controller.close();
        } catch (error) {
          console.error("Streaming chat failed", error);
          controller.error(error);
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    console.error("POST /api/conversations/[id]/messages", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to send message",
      },
      { status: 500 },
    );
  }
}
