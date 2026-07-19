import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { conversations, messages, nutritionLabels } from "@/db/schema";
import { extractNutritionFromImage } from "@/lib/claude";
import { getConversationForUser } from "@/lib/conversations";
import { getDb } from "@/lib/db";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_UPLOAD_BYTES,
  saveUploadedImage,
} from "@/lib/uploads";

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

    const db = getDb();

    const [existingLabel] = await db
      .select({ id: nutritionLabels.id })
      .from(nutritionLabels)
      .where(eq(nutritionLabels.conversationId, id))
      .limit(1);

    if (existingLabel) {
      return NextResponse.json(
        { error: "This conversation already has a nutrition label" },
        { status: 409 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file field" }, { status: 400 });
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file type. Use JPEG, PNG, or WebP." },
        { status: 400 },
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 10 MB." },
        { status: 400 },
      );
    }

    const { absolutePath, imageUrl } = await saveUploadedImage(id, file);
    const extracted = await extractNutritionFromImage(absolutePath);

    const [userMessage] = await db
      .insert(messages)
      .values({
        conversationId: id,
        role: "user",
        content: `Uploaded photo of ${extracted.food_name}`,
        imageUrl,
      })
      .returning({
        id: messages.id,
        role: messages.role,
        content: messages.content,
        imageUrl: messages.imageUrl,
        createdAt: messages.createdAt,
      });

    const [label] = await db
      .insert(nutritionLabels)
      .values({
        conversationId: id,
        foodName: extracted.food_name,
        servingSize: extracted.serving_size,
        calories: extracted.calories,
        totalFatG: String(extracted.total_fat_g),
        saturatedFatG: String(extracted.saturated_fat_g),
        transFatG: String(extracted.trans_fat_g),
        cholesterolMg: String(extracted.cholesterol_mg),
        sodiumMg: String(extracted.sodium_mg),
        totalCarbsG: String(extracted.total_carbs_g),
        dietaryFiberG: String(extracted.dietary_fiber_g),
        totalSugarsG: String(extracted.total_sugars_g),
        addedSugarsG: String(extracted.added_sugars_g),
        proteinG: String(extracted.protein_g),
        vitaminDMcg: String(extracted.vitamin_d_mcg),
        calciumMg: String(extracted.calcium_mg),
        ironMg: String(extracted.iron_mg),
        potassiumMg: String(extracted.potassium_mg),
        rawJson: extracted,
      })
      .returning();

    const [summaryMessage] = await db
      .insert(messages)
      .values({
        conversationId: id,
        role: "assistant",
        content: extracted.summary,
      })
      .returning({
        id: messages.id,
        role: messages.role,
        content: messages.content,
        imageUrl: messages.imageUrl,
        createdAt: messages.createdAt,
      });

    await db
      .update(conversations)
      .set({
        title: conversation.title ?? extracted.food_name,
        updatedAt: new Date(),
      })
      .where(eq(conversations.id, id));

    return NextResponse.json({
      imageUrl,
      nutritionLabel: label,
      summaryMessage,
      userMessage,
    });
  } catch (error) {
    console.error("POST /api/conversations/[id]/upload", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to process upload",
      },
      { status: 500 },
    );
  }
}
