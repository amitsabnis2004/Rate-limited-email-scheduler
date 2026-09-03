# Backend Service - Setup Guide

This guide details how to set up, configure, and run the backend service for the ReachInbox Email Scheduler.

---

## Prerequisites

Ensure the following tools are installed on your system:
* **Node.js**: Version `20.0.0` or higher
* **npm**: Version `10.0.0` or higher
* **Docker & Docker Compose**: Installed and running

---

## Setup & Running Instructions

### Step 1: Start Container Infrastructure
From the repository root, start PostgreSQL, Redis, and Elasticsearch in detached mode:
```powershell
docker compose up -d
```
Verify that all containers are healthy:
```powershell
docker compose ps
```

### Step 2: Configure Environment Variables
Navigate to the `backend/` directory and ensure your local `.env` file exists with the container connection parameters:
```powershell
cd backend
cp .env.example .env
```
Default connection values for the local Docker setup:
* `DATABASE_URL`: `postgresql://postgres:postgres@localhost:5432/outbox_db?schema=public`
* `REDIS_HOST`: `localhost` (Port: `6379`)
* `ELASTICSEARCH_NODE`: `http://localhost:9200`
* `PORT`: `5000`

### Step 3: Install Dependencies
Install required packages:
```powershell
npm install
```

### Step 4: Run Database Migrations
Apply the initial Prisma schema migration to your local PostgreSQL container and generate the Prisma Client:
```powershell
npx prisma migrate dev
```

### Step 5: Start Development Server
Launch the server in watch mode:
```powershell
npm run dev
```
The server will start on `http://localhost:5000`.

---

## Available Endpoints & Services

### 1. Health Diagnostics
* **`GET /api/health`**: Diagnostic check confirming PostgreSQL, Redis, and Elasticsearch connectivity.

### 2. Email Scheduling, Search & Retrieval
* **`POST /api/emails/schedule`**: Schedules a batch of emails with staggered delays.
  * Body: `{ senderEmail, subject, body, leads: string[], delayBetweenSendsSec?, startTime?, hourlyLimit? }`
* **`GET /api/emails/scheduled`**: Lists upcoming scheduled dispatches (supports `?page=1&limit=20`).
* **`GET /api/emails/sent`**: Lists delivered emails with clickable `etherealPreviewUrl` links.
* **`GET /api/emails/search`**: Full-text and fuzzy search across recipients, subjects, and body text (`?q=<keyword>&page=1&limit=20`).
* **`GET /api/emails/:id`**: Retrieves individual dispatch status and history.

### 3. Slack Integration & Alerts
* **`GET /api/slack/auth`**: Returns the Slack OAuth 2.0 authorization URL.
* **`GET /api/slack/callback`**: Handles OAuth redirect and exchanges code for access token and webhook URL.
* **`GET /api/slack/status`**: Returns current Slack connection status and channel name.
* **`POST /api/slack/disconnect`**: Disconnects and clears stored Slack credentials.

### 4. Bull-Board Queue Dashboard
* **`http://localhost:5000/admin/queues/`**: Interactive UI to view and manage BullMQ jobs in Delayed, Active, Completed, and Failed states in real time.

---

## Verifying the Service

### Automated Tests & Type Checking
```powershell
# Run all Vitest test suites (health, scheduler, rate limiting, elasticsearch)
npm test

# Run TypeScript typecheck
npm run typecheck
```

---

## Current Project Structure

```
backend/
├── prisma/
│   ├── schema.prisma              # Database schema (User, SlackIntegration, Campaign, Email)
│   └── migrations/                # Version-controlled database migrations
├── src/
│   ├── config/
│   │   ├── env.ts                 # Runtime environment validation via Zod
│   │   ├── db.ts                  # PrismaClient connection singleton
│   │   ├── redis.ts               # Redis connection instances for BullMQ and app
│   │   └── elasticsearch.ts       # Elasticsearch Client instance
│   ├── controllers/
│   │   ├── health.controller.ts   # Diagnostic health controller
│   │   ├── email.controller.ts    # Email scheduling, retrieval, and search controller
│   │   └── slack.controller.ts    # Slack OAuth authorization and status controller
│   ├── queues/
│   │   └── email.queue.ts         # BullMQ queue producer definition
│   ├── workers/
│   │   └── email.worker.ts        # BullMQ worker consumer with rate limiting and deferral
│   ├── services/
│   │   ├── email.service.ts       # Batch delay math and BullMQ enqueueing
│   │   ├── rateLimiter.service.ts # Redis atomic hourly window counters and rescheduling
│   │   ├── slack.service.ts       # Slack OAuth and alert webhook dispatcher
│   │   ├── elasticsearch.service.ts # Full-text indexing and fuzzy search engine
│   │   └── mailer.service.ts      # Nodemailer Ethereal SMTP transporter
│   ├── routes/
│   │   ├── health.routes.ts       # Route definition for /api/health
│   │   ├── email.routes.ts        # Route definitions for /api/emails (schedule, sent, search)
│   │   └── slack.routes.ts        # Route definitions for /api/slack
│   ├── app.ts                     # Express application configuration & Bull-Board mount
│   └── index.ts                   # HTTP listener entry point & worker starter
├── tests/
│   ├── health.test.ts             # Health check integration test
│   ├── scheduler.test.ts          # Queue, delay math, and worker integration tests
│   ├── rateLimiter.test.ts        # Rate limiter counter and Slack alert tests
│   └── elasticsearch.test.ts      # Full-text and fuzzy search tests
├── .env / .env.example            # Environment configurations
├── Dockerfile / .dockerignore     # Container build definitions
├── package.json                   # Dependencies and scripts
├── tsconfig.json                  # TypeScript compiler settings
└── vitest.config.ts               # Test runner configuration
```
