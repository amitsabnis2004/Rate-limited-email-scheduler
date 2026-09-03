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

## Verifying the Service

### Health Check Endpoint
To confirm that the backend server is running and actively connected to PostgreSQL, Redis, and Elasticsearch, query the health diagnostic endpoint:
```powershell
curl.exe -s http://localhost:5000/api/health
```
Expected response:
```json
{
  "status": "ok",
  "timestamp": "2026-09-03T...",
  "services": {
    "postgres": "connected",
    "redis": "connected",
    "elasticsearch": "connected"
  }
}
```

### Automated Tests & Type Checking
Run the automated test suite and TypeScript typecheck:
```powershell
# Run Vitest integration tests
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
│   │   └── health.controller.ts   # Diagnostic health controller
│   ├── routes/
│   │   └── health.routes.ts       # Route definition for /api/health
│   ├── app.ts                     # Express application configuration
│   └── index.ts                   # HTTP listener entry point
├── tests/
│   └── health.test.ts             # Health check integration test
├── .env / .env.example            # Environment configurations
├── package.json                   # Dependencies and scripts
├── tsconfig.json                  # TypeScript compiler settings
└── vitest.config.ts               # Test runner configuration
```
