import Anthropic from "@anthropic-ai/sdk";
import fs from "fs/promises";
import path from "path";
import type { nutritionLabels } from "@/db/schema";
import { buildChatMessages, countUserTurns } from "@/lib/chat-context";
import {
  CHAT_PERSONA_SYSTEM_PROMPT,
  EXTRACT_NUTRITION_TOOL,
  LABEL_EXTRACTION_SYSTEM_PROMPT,
  type ExtractNutritionResult,
} from "@/lib/prompts";

const MODEL = "claude-haiku-4-5-20251001";

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }
  return new Anthropic({ apiKey });
}

function mediaTypeFromPath(filePath: string): "image/jpeg" | "image/png" | "image/webp" {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "image/jpeg";
}

export async function extractNutritionFromImage(
  absolutePath: string,
): Promise<ExtractNutritionResult> {
  const client = getClient();
  const fileBuffer = await fs.readFile(absolutePath);
  const base64 = fileBuffer.toString("base64");
  const mediaType = mediaTypeFromPath(absolutePath);

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: LABEL_EXTRACTION_SYSTEM_PROMPT,
    tools: [EXTRACT_NUTRITION_TOOL],
    tool_choice: { type: "tool", name: "extract_nutrition" },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: mediaType,
              data: base64,
            },
          },
          {
            type: "text",
            text: "Analyze this food photo and return nutrition facts using the extract_nutrition tool.",
          },
        ],
      },
    ],
  });

  const toolBlock = response.content.find(
    (block) => block.type === "tool_use" && block.name === "extract_nutrition",
  );

  if (!toolBlock || toolBlock.type !== "tool_use") {
    throw new Error("Claude did not return extract_nutrition tool output");
  }

  return toolBlock.input as ExtractNutritionResult;
}

type DbMessage = {
  role: string;
  content: string;
  imageUrl: string | null;
};

export async function streamChatReply({
  label,
  history,
  userContent,
  imageUrl,
}: {
  label: typeof nutritionLabels.$inferSelect;
  history: DbMessage[];
  userContent: string;
  imageUrl: string | null;
}) {
  const client = getClient();
  const userTurns = countUserTurns(history);
  const includeImage = userTurns < 5;

  const messages = await buildChatMessages({
    label,
    history,
    userContent,
    imageUrl,
    includeImage,
  });

  return client.messages.stream({
    model: MODEL,
    max_tokens: 1024,
    system: CHAT_PERSONA_SYSTEM_PROMPT,
    messages,
  });
}

export async function generateConversationTitle({
  foodName,
  firstUserMessage,
}: {
  foodName: string;
  firstUserMessage: string;
}) {
  const client = getClient();
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 32,
    messages: [
      {
        role: "user",
        content: `Generate a 3-5 word title for this food chat.\nFood: ${foodName}\nFirst user message: ${firstUserMessage}\nReply with title only.`,
      },
    ],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  return textBlock?.type === "text" ? textBlock.text.trim() : null;
}
