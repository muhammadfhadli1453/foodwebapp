import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { customType } from "drizzle-orm/pg-core";

const vector = customType<{ data: number[] | null; driverData: string | null }>(
  {
    dataType() {
      return "vector(1024)";
    },
    toDriver(value) {
      if (value == null) return null;
      return `[${value.join(",")}]`;
    },
    fromDriver(value) {
      if (value == null) return null;
      return value
        .slice(1, -1)
        .split(",")
        .map((n) => Number(n.trim()));
    },
  },
);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .references(() => users.id)
      .notNull(),
    title: text("title"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("conversations_user_updated_idx").on(table.userId, table.updatedAt),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .references(() => conversations.id, { onDelete: "cascade" })
      .notNull(),
    role: text("role").notNull(),
    content: text("content").notNull(),
    imageUrl: text("image_url"),
    embedding: vector("embedding"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check("messages_role_check", sql`${table.role} IN ('user', 'assistant')`),
    index("messages_conversation_created_idx").on(
      table.conversationId,
      table.createdAt,
    ),
  ],
);

export const nutritionLabels = pgTable("nutrition_labels", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id")
    .references(() => conversations.id, { onDelete: "cascade" })
    .notNull(),
  foodName: text("food_name").notNull(),
  servingSize: text("serving_size").notNull(),
  calories: integer("calories").notNull(),
  totalFatG: numeric("total_fat_g").notNull(),
  saturatedFatG: numeric("saturated_fat_g").notNull(),
  transFatG: numeric("trans_fat_g").notNull(),
  cholesterolMg: numeric("cholesterol_mg").notNull(),
  sodiumMg: numeric("sodium_mg").notNull(),
  totalCarbsG: numeric("total_carbs_g").notNull(),
  dietaryFiberG: numeric("dietary_fiber_g").notNull(),
  totalSugarsG: numeric("total_sugars_g").notNull(),
  addedSugarsG: numeric("added_sugars_g").notNull(),
  proteinG: numeric("protein_g").notNull(),
  vitaminDMcg: numeric("vitamin_d_mcg").notNull(),
  calciumMg: numeric("calcium_mg").notNull(),
  ironMg: numeric("iron_mg").notNull(),
  potassiumMg: numeric("potassium_mg").notNull(),
  rawJson: jsonb("raw_json").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  conversations: many(conversations),
}));

export const conversationsRelations = relations(
  conversations,
  ({ one, many }) => ({
    user: one(users, {
      fields: [conversations.userId],
      references: [users.id],
    }),
    messages: many(messages),
    nutritionLabel: one(nutritionLabels),
  }),
);

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}));

export const nutritionLabelsRelations = relations(
  nutritionLabels,
  ({ one }) => ({
    conversation: one(conversations, {
      fields: [nutritionLabels.conversationId],
      references: [conversations.id],
    }),
  }),
);
