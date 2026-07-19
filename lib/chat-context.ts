import fs from "fs/promises";
import path from "path";
import type { nutritionLabels } from "@/db/schema";
import { getUploadDir } from "@/lib/uploads";

type DbMessage = {
  role: string;
  content: string;
  imageUrl: string | null;
};

type DbLabel = typeof nutritionLabels.$inferSelect;

type ClaudeContentBlock =
  | { type: "text"; text: string }
  | {
      type: "image";
      source: {
        type: "base64";
        media_type: "image/jpeg" | "image/png" | "image/webp";
        data: string;
      };
    };

type ClaudeMessage = {
  role: "user" | "assistant";
  content: string | ClaudeContentBlock[];
};

function mediaTypeFromPath(filePath: string): "image/jpeg" | "image/png" | "image/webp" {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "image/jpeg";
}

function imageUrlToAbsolutePath(imageUrl: string) {
  const prefix = "/api/uploads/";
  if (!imageUrl.startsWith(prefix)) {
    return null;
  }
  const relative = imageUrl.slice(prefix.length);
  return path.join(getUploadDir(), ...relative.split("/"));
}

async function loadImageBlock(
  imageUrl: string,
): Promise<ClaudeContentBlock | null> {
  const absolutePath = imageUrlToAbsolutePath(imageUrl);
  if (!absolutePath) {
    return null;
  }

  try {
    const buffer = await fs.readFile(absolutePath);
    return {
      type: "image",
      source: {
        type: "base64",
        media_type: mediaTypeFromPath(absolutePath),
        data: buffer.toString("base64"),
      },
    };
  } catch {
    return null;
  }
}

export async function buildChatMessages({
  label,
  history,
  userContent,
  imageUrl,
  includeImage,
}: {
  label: DbLabel;
  history: DbMessage[];
  userContent: string;
  imageUrl: string | null;
  includeImage: boolean;
}): Promise<ClaudeMessage[]> {
  const labelContext = {
    food_name: label.foodName,
    serving_size: label.servingSize,
    calories: label.calories,
    total_fat_g: label.totalFatG,
    saturated_fat_g: label.saturatedFatG,
    trans_fat_g: label.transFatG,
    cholesterol_mg: label.cholesterolMg,
    sodium_mg: label.sodiumMg,
    total_carbs_g: label.totalCarbsG,
    dietary_fiber_g: label.dietaryFiberG,
    total_sugars_g: label.totalSugarsG,
    added_sugars_g: label.addedSugarsG,
    protein_g: label.proteinG,
    vitamin_d_mcg: label.vitaminDMcg,
    calcium_mg: label.calciumMg,
    iron_mg: label.ironMg,
    potassium_mg: label.potassiumMg,
    raw_json: label.rawJson,
  };

  const recentHistory = history.slice(-20).map((message) => ({
    role: message.role as "user" | "assistant",
    content: message.content,
  }));

  const claudeMessages: ClaudeMessage[] = [
    {
      role: "user",
      content: `Nutrition label context (AI-estimated):\n${JSON.stringify(labelContext, null, 2)}`,
    },
    {
      role: "assistant",
      content: "Understood. I have the nutrition label context and am ready to help.",
    },
    ...recentHistory,
  ];

  const userBlocks: ClaudeContentBlock[] = [{ type: "text", text: userContent }];

  if (includeImage && imageUrl) {
    const imageBlock = await loadImageBlock(imageUrl);
    if (imageBlock) {
      userBlocks.unshift(imageBlock);
    }
  }

  claudeMessages.push({ role: "user", content: userBlocks });

  return claudeMessages;
}

export function countUserTurns(history: DbMessage[]) {
  return history.filter((message) => message.role === "user").length;
}
