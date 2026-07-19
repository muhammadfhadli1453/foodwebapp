import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { conversations } from "@/db/schema";
import { getDb } from "@/lib/db";
import { getCurrentUserId } from "@/lib/user";

export async function GET() {
  try {
    const db = getDb();
    const userId = getCurrentUserId();

    const rows = await db
      .select({
        id: conversations.id,
        title: conversations.title,
        updatedAt: conversations.updatedAt,
      })
      .from(conversations)
      .where(eq(conversations.userId, userId))
      .orderBy(desc(conversations.updatedAt));

    return NextResponse.json({ conversations: rows });
  } catch (error) {
    console.error("GET /api/conversations", error);
    return NextResponse.json(
      { error: "Failed to list conversations" },
      { status: 500 },
    );
  }
}

export async function POST() {
  try {
    const db = getDb();
    const userId = getCurrentUserId();

    const [conversation] = await db
      .insert(conversations)
      .values({ userId })
      .returning({
        id: conversations.id,
        title: conversations.title,
        createdAt: conversations.createdAt,
      });

    return NextResponse.json(conversation, { status: 201 });
  } catch (error) {
    console.error("POST /api/conversations", error);
    return NextResponse.json(
      { error: "Failed to create conversation" },
      { status: 500 },
    );
  }
}
