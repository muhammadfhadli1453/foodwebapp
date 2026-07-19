# Food Webapp

Upload food photos, get AI-estimated nutrition labels, and chat about your meals.

## Prerequisites

- Node 20+ (Node 22 recommended)
- npm
- Docker (for local Postgres + pgvector)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment variables and fill in your Anthropic API key:

```bash
cp .env.example .env.local
```

3. Start Postgres:

```bash
docker compose up -d
```

4. Run migrations and seed the test user:

```bash
npm run db:migrate
npm run db:seed
```

5. Start the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `ANTHROPIC_API_KEY` | Anthropic API key (required for nutrition analysis + chat) |
| `SEED_USER_ID` | UUID of the single dev user |
| `UPLOAD_DIR` | Local folder for uploaded food photos |
| `NEXT_PUBLIC_APP_URL` | App URL (default `http://localhost:3000`) |

Never commit `.env`, `.env.local`, or real API keys. Only `.env.example` belongs in git.

## Features

- Upload a food photo → AI-estimated FDA-style nutrition label
- Streaming chat about the food (Claude Haiku 4.5)
- ChatGPT-style sidebar with conversation history
- Postgres + pgvector (Docker) for persistence

See [food-webapp-plan.md](./food-webapp-plan.md) for the full product plan.
