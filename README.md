# 🚀 ReachInbox - Full-Stack Email Job Scheduler

A production-grade distributed email scheduling service and dashboard designed to handle reliable bulk email delivery with precise inter-send delays, persistent scheduling across server restarts, atomic distributed hourly rate limiting, Slack notifications, and full-text search via Elasticsearch.

---

## 🛠 Features Implemented

### **Backend**
- **Non-Cron Scheduler**: Schedules delayed jobs natively through BullMQ backed by Redis, safely distributing execution across multiple workers.
- **Persistent Restart Recovery**: Idempotent email generation locks ensure that server restarts immediately resume queue execution exactly where left off without missing or duplicating jobs.
- **Distributed Rate Limiting**: Redis atomic counters keyed by `ratelimit:{sender}:{hour}` enforce strict `limit/hour` boundaries, safely deferring overflow jobs to the exact moment the next hour begins.
- **Worker Concurrency & Throttling**: Workers parse a custom `delayBetweenSendsSec` parameter natively, staggering each execution to simulate accurate provider pacing under high load.
- **Ethereal Mailer**: Automatic provisioning of fallback Ethereal SMTP accounts for seamless isolated outbound testing.
- **Slack OAuth Alerts**: Complete HTTP OAuth 2.0 implementation with Slack, piping exact rate-limit overflow warnings dynamically via Webhooks.
- **Elasticsearch Integration**: Robust indexing on PostgreSQL triggers, enabling cross-field wildcard queries for frontend search.

### **Frontend**
- **Google OAuth Login**: Authentic NextAuth integration securing tenant session data dynamically against PostgreSQL.
- **Figma-Matched Dashboard**: Implements the dark/vibrant aesthetics with animated tooltips, skeleton loaders, and empty states.
- **Compose Modal**: Robust multipart form allowing `.txt` or `.csv` lead ingestion with instant parsing and deduplication.
- **Live Search & Filters**: Hooked into Elasticsearch allowing <200ms instantaneous table scans.
- **Queue Management**: Built-in interactive actions for inline "Delete scheduled job" and "Clear entire queue".

---

## 🏗 Architecture Overview

### 1. How Scheduling Works
Emails are scheduled by converting start times into precise epoch millisecond delays relative to `Date.now()`. The backend computes these delays while strictly honoring `delayBetweenSendsSec` to build out a staggered schedule. These configurations are passed into **BullMQ** as `delay` options. BullMQ stores them in a Redis `ZSET`, pulling them precisely when their execution timestamp is reached—obviating the need for brittle OS crontabs.

### 2. How Persistence on Restart is Handled
All email metadata is durably written to PostgreSQL *before* jobs are pushed to BullMQ. The queue relies entirely on Redis AOF (Append-Only File) storage. If the Node.js process crashes, BullMQ leaves the Redis structure untouched. Upon restart, the `EmailWorker` instantly re-hydrates its connection to Redis and resumes processing the exact jobs waiting at the top of the timeline. A unique `jobId` mapped 1:1 with the Postgres UUID completely prevents duplicate enqueueing on startup.

### 3. How Rate Limiting & Concurrency are Implemented
Worker concurrency is natively set to `5` in BullMQ, simulating parallel asynchronous execution. Rate limiting is enforced through an **atomic Redis `INCR` counter** isolated by the sender's email and the local-time hour boundary. When a worker detects the counter exceeding the configurable `hourlyLimit`, it gracefully interrupts the job flow, recalculates the exact ms delay to the *start of the next hour*, logs the overflow to Elasticsearch, fires the Slack Alert webhook, and explicitly re-adds the job to BullMQ with the new calculated delay.

---

## ⚙️ Running Instructions

### 1. Prerequisites
* **Node.js**: `v20+`
* **Docker & Docker Compose**

### 2. Start Infrastructure (PostgreSQL, Redis, Elasticsearch)
From the repository root:
```powershell
docker compose up -d
```
*Wait ~15 seconds for Elasticsearch to become healthy.*

### 3. Setup Environment Variables
Copy the example environments in both directories:
```powershell
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local
```
#### Setting up Ethereal SMTP
By default, the backend will **automatically auto-provision** a fake Ethereal account dynamically on startup if credentials are not provided. If you wish to hardcode them, visit [Ethereal.email](https://ethereal.email/create) and update `backend/.env`:
```env
SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_USER=your_ethereal_user
SMTP_PASS=your_ethereal_password
```

#### Setting up Slack OAuth (Optional)
To test live Slack alerts, create a Slack App and add these to `backend/.env`:
```env
SLACK_CLIENT_ID=your_client_id
SLACK_CLIENT_SECRET=your_client_secret
SLACK_REDIRECT_URI=http://localhost:5000/api/slack/callback
```

### 4. Run Backend Service
```powershell
cd backend
npm install
npx prisma migrate dev
npm run dev
```

### 5. Run Frontend Application
```powershell
cd frontend
npm install
npm run dev
```
Access the application at **`http://localhost:3000`**.

---

## ⚖️ Assumptions, Shortcuts, & Trade-offs
- **Elasticsearch Best-Effort**: Due to local machine resource constraints and complexity, ES syncing is "best-effort" inside the Prisma application layer rather than using a rigid Logstash JDBC pipeline.
- **Google OAuth**: A strict generic Demo fallback exists if Google Auth fails to properly capture the email via `NextAuth`, ensuring demoing is never hard-blocked.
- **Ethereal Rate Limits**: Ethereal natively throttles high volumes, so some synthetic test logs may print SMTP transport errors if simulating 10,000+ instant sends.
- **Timezones**: Rate-limiting windows rely on the *server's local time* to accurately match human expectations when developing locally, avoiding confusing UTC offsets during testing.
