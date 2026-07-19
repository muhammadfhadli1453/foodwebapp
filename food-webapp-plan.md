# Food Webapp — Plan.md

## 1. Goal

A web app where a user uploads a photo of food and:
1. Gets back an FDA-style nutrition facts label (estimated from the image).
2. Can have a smooth, natural, streaming back-and-forth chat about that food (ingredients, calories, swaps, portioning, etc.).
3. Has a ChatGPT-style sidebar with past conversations, backed by local Postgres + pgvector.

Single seed user for testing — no auth/multi-tenant work needed yet.

**UI disclaimer copy** (shown near the nutrition label and in the chat footer):

> Nutrition values are AI-estimated from your photo and are not lab-verified.

---

## 2. Tech Stack

| Layer | Choice |
|---|---|
| Runtime | Node 20+, pnpm |
| Frontend | Next.js 15 (App Router), React, Tailwind |
| Backend | Next.js Route Handlers (API routes) — no separate backend needed |
| LLM | Claude Haiku 4.5 (`claude-haiku-4-5-20251001`) via Anthropic SDK, streaming |
| DB | Postgres 16 + `pgvector` extension, running locally (Docker) |
| ORM | **Drizzle** (lighter, good pgvector support) |
| Image handling | Local `/uploads` folder for dev; store URL/path in DB; swap for S3 before deployment |
| Embeddings | Deferred to Milestone 6 (Phase 6) — Voyage AI or OpenAI when implemented |
| Markdown | `react-markdown` with incremental append during streaming |

---

## 3. Architecture

```mermaid
flowchart TB
  subgraph frontend [Next.js Frontend]
    Sidebar
    ChatPage["chat/id page"]
    NutritionLabel
    Composer
  end

  subgraph api [Route Handlers]
    ConvAPI["/api/conversations"]
    UploadAPI["/api/conversations/id/upload"]
    MessagesAPI["/api/conversations/id/messages"]
  end

  subgraph external [External]
    Claude["Claude Haiku 4.5"]
  end

  subgraph data [Postgres pgvector]
    Users
    Conversations
    Messages
    NutritionLabels
  end

  subgraph storage [Local FS]
    Uploads["/uploads"]
  end

  Sidebar --> ConvAPI
  ChatPage --> UploadAPI
  Composer --> MessagesAPI
  ConvAPI --> data
  UploadAPI --> Claude
  UploadAPI --> Uploads
  UploadAPI --> data
  MessagesAPI --> Claude
  MessagesAPI --> data
```

---

## 4. Core User Flow

1. User opens app → sees sidebar with past chats (ChatGPT-style) + "New chat" button.
2. User starts new chat → uploads a food photo.
3. Backend sends image to Claude Haiku 4.5 with a structured prompt asking it to:
   - Identify the food/dish and likely ingredients.
   - Estimate a nutrition facts label (calories, fat, carbs, protein, sugar, sodium, fiber, serving size) formatted per FDA label conventions.
   - Return this via the `extract_nutrition` tool *and* a natural-language summary.
4. Nutrition label renders as a UI component (styled like the real FDA label) above the chat.
5. User chats about the food — model has the image + label + conversation history as context.
6. Every assistant response streams token-by-token into the UI.
7. Chat gets saved to Postgres; sidebar updates with a title (auto-generated from first message).

### Upload → label sequence

```mermaid
sequenceDiagram
  participant User
  participant UI
  participant UploadAPI
  participant Claude
  participant DB

  User->>UI: Drop food photo
  UI->>UploadAPI: POST multipart image
  UploadAPI->>DB: Save image path on first user message
  UploadAPI->>Claude: Image + extract_nutrition tool
  Claude-->>UploadAPI: Tool result JSON
  UploadAPI->>DB: Insert nutrition_labels + assistant summary
  UploadAPI-->>UI: Label + summary
  UI->>User: Render NutritionLabel + chat bubble
```

---

## 5. Data Model (Postgres + pgvector)

```sql
-- users (seeded with exactly 1 row for now)
users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
)

-- conversations (sidebar entries)
conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  title TEXT,               -- auto-generated summary of first message
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
)

-- messages
messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT CHECK (role IN ('user','assistant')),
  content TEXT,
  image_url TEXT,            -- nullable, set on the first user message
  embedding VECTOR(1024),    -- nullable; no writes until Milestone 6
  created_at TIMESTAMPTZ DEFAULT now()
)

-- nutrition_labels (one per conversation/food item)
nutrition_labels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  food_name TEXT,
  serving_size TEXT,
  calories INT,
  total_fat_g NUMERIC,
  saturated_fat_g NUMERIC,
  trans_fat_g NUMERIC,
  cholesterol_mg NUMERIC,
  sodium_mg NUMERIC,
  total_carbs_g NUMERIC,
  dietary_fiber_g NUMERIC,
  total_sugars_g NUMERIC,
  added_sugars_g NUMERIC,
  protein_g NUMERIC,
  vitamin_d_mcg NUMERIC,
  calcium_mg NUMERIC,
  iron_mg NUMERIC,
  potassium_mg NUMERIC,
  raw_json JSONB,             -- full structured response for anything not modeled above
  created_at TIMESTAMPTZ DEFAULT now()
)
```

### Drizzle mapping ([db/schema.ts](db/schema.ts))

The Drizzle schema mirrors the SQL above. Additional notes:

- Define `relations()` for `conversations` → `messages`, `nutrition_labels`.
- Index on `conversations(user_id, updated_at DESC)` for sidebar listing.
- Index on `messages(conversation_id, created_at)` for chat load.
- `embedding vector(1024)` nullable — column present in initial migration but no writes and no vector index until Milestone 6.

pgvector is used for optional "search my past chats" semantic search from the sidebar (Milestone 6). It is not required for the core nutrition-label + chat flow.

---

## 6. API Routes (Next.js Route Handlers)

All routes assume the seed user from `SEED_USER_ID` env var — no auth middleware.

### `POST /api/conversations`

Create a new conversation.

**Response:**
```json
{ "id": "uuid", "title": null, "createdAt": "2026-01-01T00:00:00.000Z" }
```

### `GET /api/conversations`

List conversations for sidebar.

**Response:**
```json
{
  "conversations": [
    { "id": "uuid", "title": "Grilled salmon bowl", "updatedAt": "2026-01-01T00:00:00.000Z" }
  ]
}
```

Ordered by `updated_at DESC`.

### `GET /api/conversations/[id]`

Fetch full conversation with messages and nutrition label.

**Response:**
```json
{
  "conversation": { "id": "uuid", "title": "...", "createdAt": "...", "updatedAt": "..." },
  "messages": [{ "id": "uuid", "role": "user", "content": "...", "imageUrl": null, "createdAt": "..." }],
  "nutritionLabel": { "foodName": "...", "calories": 450, "...": "..." }
}
```

`nutritionLabel` is `null` if upload/analysis has not completed yet.

### `POST /api/conversations/[id]/upload`

Accept image, store it, run nutrition analysis.

**Body:** `multipart/form-data` with field `file` (jpeg, png, webp; max 10 MB).

**Flow:**
1. Validate conversation exists and belongs to seed user.
2. Save file to `UPLOAD_DIR/{conversationId}/{filename}`.
3. Call Claude with image + label-extraction prompt (tool use).
4. Insert `nutrition_labels` row + assistant summary message; set `image_url` on the first user message.
5. Return label + summary to client.

**Response:**
```json
{
  "imageUrl": "/api/uploads/{conversationId}/{filename}",
  "nutritionLabel": { "...": "..." },
  "summaryMessage": { "id": "uuid", "role": "assistant", "content": "..." }
}
```

Store `image_url` as `/api/uploads/{conversationId}/{filename}` (served via a static/route handler).

### `POST /api/conversations/[id]/messages`

Send a chat message; stream Claude's response.

**Body:**
```json
{ "content": "Is this too much sodium?" }
```

**Response:** streaming `text/plain` body (Fetch + `ReadableStream` on the client). Tokens appended as they arrive from `client.messages.stream`.

**Side effects** (after stream completes):
- Persist user message + full assistant message.
- Update `conversations.updated_at`.
- If `title` is null, fire async title-generation Haiku call (non-blocking).

### `DELETE /api/conversations/[id]`

Delete conversation. Cascade deletes messages + nutrition label. Optionally delete the conversation's upload folder from disk.

---

## 7. Making the Chat Feel Smooth & Natural

- **Streaming everywhere**: use the Anthropic SDK's streaming mode (`client.messages.stream`) and pipe tokens into a `ReadableStream` returned from the route handler. Frontend uses a custom `useStreamingChat` hook: `fetch` + `ReadableStream` reader, appending tokens as they arrive.
- **Optimistic UI**: show the user's message immediately, show a typing indicator, then swap in streamed tokens.
- **System prompt with persona**: give Claude a system prompt establishing it as a friendly, knowledgeable nutrition companion — conversational, not clinical. Avoid restating the whole label every reply; only reference relevant numbers.
- **Context management**: always include the nutrition label JSON + image reference in context, not just chat history, so follow-up questions ("is this too much sugar for me?") stay grounded without the user re-explaining.
- **Conversation title generation**: after the first user+assistant exchange, fire a separate non-streaming Haiku call (async, doesn't block chat):

  ```
  Generate a 3-5 word title for this food chat.
  Food: {food_name}
  First user message: {content}
  Reply with title only.
  ```

- **Debounced typing indicators / no jank**: render streamed text with `react-markdown` — append plain text during streaming, re-render markdown only when the message completes (or use append-only text node until done).
- **Error/retry handling**: if the stream drops, show a "Continue" affordance rather than losing the partial response.

### Chat context assembly (per follow-up message)

Built server-side on each `POST /api/conversations/[id]/messages` call:

**System prompt** (static): nutrition companion persona + disclaimer behavior.

**Context blocks:**
1. Nutrition label JSON (from DB) — always included.
2. Image (base64 from stored file) — include for the **first 5 user turns**, then label-only to save tokens.
3. Last **20 messages** or ~8k tokens, whichever is smaller.

---

## 8. Frontend Structure (Next.js App Router)

### Routes

| Route | Behavior |
|---|---|
| `/` | Redirect to `/chat/new` |
| `/chat/new` | Create conversation via `POST /api/conversations`, redirect to `/chat/[id]` with upload dropzone visible |
| `/chat/[id]` | Load conversation; if no label yet → show `UploadDropzone`; else render label + chat |

### File layout

```
app/
  layout.tsx                # shell: sidebar + main panel
  page.tsx                  # redirects to /chat/new
  chat/
    new/page.tsx            # creates conversation, redirects to /chat/[id]
    [id]/page.tsx           # main chat view (label + messages + input)
  api/
    conversations/route.ts
    conversations/[id]/route.ts
    conversations/[id]/upload/route.ts
    conversations/[id]/messages/route.ts
    uploads/[...path]/route.ts   # serve files from UPLOAD_DIR
components/
  Sidebar.tsx                # list of conversations, ChatGPT-style
  NutritionLabel.tsx         # renders FDA-style label from data
  ChatWindow.tsx             # message list, streaming renderer
  MessageBubble.tsx
  UploadDropzone.tsx
  Composer.tsx                 # text input + send button
hooks/
  useStreamingChat.ts        # fetch + ReadableStream reader for chat
lib/
  db.ts                        # Drizzle client
  claude.ts                    # Anthropic client wrapper (stream helper, image encoding)
  prompts.ts                   # system prompts for label extraction + chat persona
db/
  schema.ts
  seed.ts                      # seeds the single test user
```

### Sidebar UX

- "New chat" button at top.
- Truncate long titles with ellipsis.
- Highlight active conversation.
- Delete with confirm dialog.
- Relative timestamps ("2h ago") — optional, Milestone 5 polish.

---

## 9. Prompt Design

### Label extraction (`extract_nutrition` tool)

Ask Claude to identify the dish, estimate a realistic serving size, and produce FDA-label-shaped values modeled after the FDA "How to Understand and Use the Nutrition Facts Label" reference. Use **Claude tool use** (single tool) instead of free-form JSON for reliable parsing.

**Tool name:** `extract_nutrition`

**Tool input schema** (maps to `nutrition_labels` + `raw_json`):

```json
{
  "food_name": "string",
  "serving_size": "string",
  "calories": "integer",
  "total_fat_g": "number",
  "saturated_fat_g": "number",
  "trans_fat_g": "number",
  "cholesterol_mg": "number",
  "sodium_mg": "number",
  "total_carbs_g": "number",
  "dietary_fiber_g": "number",
  "total_sugars_g": "number",
  "added_sugars_g": "number",
  "protein_g": "number",
  "vitamin_d_mcg": "number",
  "calcium_mg": "number",
  "iron_mg": "number",
  "potassium_mg": "number",
  "ingredients": ["string"],
  "disclaimer": "string",
  "summary": "string"
}
```

- `ingredients` and `disclaimer` stored in `raw_json` alongside the full tool response.
- `summary` becomes the first assistant chat message shown below the label.

### Chat persona prompt

- Friendly registered-dietitian-adjacent tone, concise.
- Ask at most one clarifying question at a time.
- Reference label data naturally rather than dumping numbers.
- Remind users estimates are not lab-verified when discussing health decisions.

---

## 10. Milestones

1. **Scaffolding** — Next.js app, Postgres + pgvector via Docker Compose, Drizzle schema + migrations, seed script for 1 user.
   - **Done when:** `docker compose up`, migrate, seed, `GET /api/conversations` returns `[]`, app loads blank shell with sidebar.

2. **Upload → Label pipeline** — image upload endpoint, Claude Haiku call with image, parse into `nutrition_labels`, render `NutritionLabel` component.
   - **Done when:** upload photo → FDA-style label renders; row in `nutrition_labels`; disclaimer visible.

3. **Chat + streaming** — messages endpoint with stream response, `ChatWindow` with live token rendering, persist messages.
   - **Done when:** send message → tokens appear live → refresh page → history persists.

4. **Sidebar** — conversation list, new chat, delete, auto-title generation.
   - **Done when:** list shows titles; new/delete work; auto-title after first exchange.

5. **Polish** — loading states, error handling, mobile layout, label styling to match real FDA label closely.
   - **Done when:** mobile layout works; stream error shows retry; loading skeletons on upload and chat.

6. **(Optional) Semantic search** — embed messages, pgvector similarity search from sidebar search box.
   - **Done when:** sidebar search box returns relevant past conversations by semantic similarity.

---

## 11. Environment & Local Dev

### Required env vars

```bash
DATABASE_URL=postgresql://foodapp:foodapp@localhost:5432/foodapp
ANTHROPIC_API_KEY=sk-ant-...
SEED_USER_ID=<uuid from seed script>
UPLOAD_DIR=./uploads
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Copy to `.env.local` for local development. Never commit secrets.

### Docker Compose

Single Postgres service:

- Image: `pgvector/pgvector:pg16`
- Credentials: `foodapp` / `foodapp`, database `foodapp`
- Volume for data persistence
- Init script: `CREATE EXTENSION IF NOT EXISTS vector;`
- Port: `5432:5432`

### Dev commands

```bash
docker compose up -d
pnpm drizzle-kit migrate
pnpm db:seed
pnpm dev
```

---

## 12. Resolved Decisions & Remaining Open Questions

### Resolved

| Topic | Decision |
|---|---|
| ORM | **Drizzle** |
| Image storage | **Local `/uploads`** served via `/api/uploads/[...path]` |
| Auth | **Hardcoded seed user** via `SEED_USER_ID` env var |
| Streaming transport | **Fetch + `ReadableStream`** (not SSE) |
| Label extraction | **Claude tool use** (`extract_nutrition` schema) |
| Chat hook | **Custom `useStreamingChat`** (no Vercel AI SDK) |
| Embeddings | **Deferred to Milestone 6** — column nullable, no writes until then |
| Markdown rendering | **`react-markdown`** with incremental append during stream |
| Upload limits | **10 MB max**; formats: jpeg, png, webp |

### Remaining open questions

- Object storage provider and migration path when moving beyond local dev (S3, R2, etc.).
- Whether to add conversation rename in the sidebar (delete + auto-title are in scope; rename is not yet specified).
- Embedding provider choice (Voyage AI vs OpenAI) — decide when starting Milestone 6.
