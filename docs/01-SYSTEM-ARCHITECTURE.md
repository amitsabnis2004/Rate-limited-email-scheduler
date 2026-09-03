# 01 - System Architecture & Tech Stack

## 1. System Overview

The ReachInbox Email Scheduler is a distributed, fault-tolerant job processing system. It enables users to schedule and dispatch bulk email campaigns with granular delays, hourly rate limits, automated rescheduling upon limit breach, Slack alerting, full-text search via Elasticsearch, and real-time queue observability.

```
                          ┌─────────────────────────────────────────┐
                          │         Frontend Client (Next.js)       │
                          │   - Google OAuth (User Session)         │
                          │   - Lead CSV Parser & Compose Modal     │
                          │   - Scheduled & Sent Emails Tables      │
                          │   - Slack Integration Manager           │
                          │   - Real-time Bull-Board Queue Monitor  │
                          └────────────────────┬────────────────────┘
                                               │ REST API
                                               ▼
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│                               Backend Server (Express + TypeScript)                       │
│                                                                                           │
│  ┌──────────────────┐   ┌────────────────────────┐   ┌─────────────────────────────────┐  │
│  │   Auth & User    │   │    Email Management    │   │        Slack Integration        │  │
│  │    Controller    │   │       Controller       │   │           Controller            │  │
│  └────────┬─────────┘   └───────────┬────────────┘   └────────────────┬────────────────┘  │
│           │                         │                                 │                   │
│           ▼                         ▼                                 ▼                   │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                         Database Layer (PostgreSQL via Prisma ORM)                  │  │
│  │  - User Records          - Email Jobs (Scheduled/Sent)     - Slack Tokens & Channels│  │
│  └──────────────────────────────────┬──────────────────────────────────────────────────┘  │
│                                     │                                                     │
│                                     ▼                                                     │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                            Search Layer (Elasticsearch Client)                      │  │
│  │  - Indexes: emails_index (recipient, subject, body, status, scheduledAt, sentAt)    │  │
│  └──────────────────────────────────┬──────────────────────────────────────────────────┘  │
│                                     │                                                     │
│                                     ▼                                                     │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                               BullMQ Queue Producer                                 │  │
│  │  - Creates delayed jobs with idempotency keys (jobId = email.id)                    │  │
│  └──────────────────────────────────┬──────────────────────────────────────────────────┘  │
└─────────────────────────────────────┼─────────────────────────────────────────────────────┘
                                      │ Redis Connection (Job State & Delays)
                                      ▼
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│                                   BullMQ Worker Service                                   │
│                                                                                           │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐  │
│  │ 1. Job Pickup (Delayed timer triggers in Redis)                                     │  │
│  │ 2. Check Hourly Rate Limit in Redis (Key: ratelimit:{sender}:{YYYY-MM-DD-HH})       │  │
│  │    ├── EXCEEDED:                                                                    │  │
│  │    │    ├── Send Slack notification (if connected)                                  │  │
│  │    │    └── Reschedule job to next hour window via job.moveToDelayed()              │  │
│  │    │                                                                                │  │
│  │    └── WITHIN LIMIT:                                                                │  │
│  │         ├── Increment Redis counter                                                 │  │
│  │         ├── Apply provider delay (e.g. 2-5 sec sleep)                               │  │
│  │         ├── Send email via Ethereal SMTP (Nodemailer)                               │  │
│  │         ├── Update PostgreSQL record -> status: SENT, sentAt: now()                 │  │
│  │         └── Update Elasticsearch Document                                           │  │
│  └─────────────────────────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Technology Stack Breakdown

| Layer | Technology | Rationale & Responsibility |
|---|---|---|
| **Backend Framework** | Node.js + TypeScript + Express.js | Strongly-typed API server with high asynchronous I/O performance. |
| **Queue & Scheduling** | BullMQ + Redis | Persistent delayed job scheduling without cron. Guarantees survival across process restarts. |
| **Primary Database** | PostgreSQL + Prisma ORM | Relational source of truth for users, campaigns, email records, and OAuth credentials. |
| **Search Engine** | Elasticsearch | High-throughput full-text search indexing recipient addresses, subjects, and email bodies. |
| **Email SMTP** | Ethereal Email (Nodemailer) | Virtual SMTP provider providing web-accessible message previews for testing. |
| **Frontend Application** | Next.js 14 (App Router) + TypeScript | Modern SSR/CSR frontend with typed API interaction. |
| **Styling & UI Components** | Tailwind CSS + Lucide Icons + Radix UI | Production-grade responsive interface following design system standards. |
| **Queue Visualizer** | `@bull-board/express` | Real-time queue inspector mounted at `/admin/queues`. |
| **Authentication** | Google OAuth 2.0 | Standard identity provider for secure user access. |
| **Alerting** | Slack Web API / Incoming Webhooks | Instant notification mechanism upon rate-limit exhaustion. |
| **Unit & Integration Testing** | Vitest + Supertest | Rapid test runner for backend services, APIs, and pure logic. |
| **Component Testing** | React Testing Library + Vitest | Isolated UI component validation and state verification. |
| **End-to-End (E2E) Testing** | Playwright | Full-stack automated browser validation across complete user flows. |
| **Infrastructure** | Docker Compose | Reproducible local orchestration of PostgreSQL, Redis, and Elasticsearch. |

---

## 3. Directory Layout (Decoupled Services)

The codebase is organized into independent root directories for the frontend and backend services. Each service maintains its own package manifests, build toolchains, type definitions, and environment configurations:

* `docker-compose.yml`: Orchestrates local containers for PostgreSQL, Redis, and Elasticsearch.
* `docs/`: System design specifications, architecture, and verification documentation.
* `backend/`: Independent Node.js + TypeScript service
  * `package.json`: Backend dependencies and execution scripts.
  * `tsconfig.json`: Backend TypeScript compiler configuration.
  * `.env.example`: Backend environment variable template.
  * `src/config/`: Configuration modules for Redis, PostgreSQL, Elasticsearch, SMTP, and OAuth.
  * `src/controllers/`: Request handlers for authentication, email scheduling, search, and Slack.
  * `src/middleware/`: Authentication guards, schema validators, and centralized error handling.
  * `src/queues/`: BullMQ queue instance definitions and batch producer methods.
  * `src/workers/`: BullMQ worker lifecycle consumers, concurrency, delay pacing, and rate limiting.
  * `src/services/`: Mailer transporter, Elasticsearch client sync, and Slack webhook integration.
  * `src/routes/`: Express router endpoint declarations and Bull-Board mounting.
  * `src/prisma/`: Schema definitions and migration files.
  * `src/index.ts`: Application bootstrap entry point.
  * `tests/`: Unit and integration test suites (scheduler logic, API contracts, rate limiting).
* `frontend/`: Independent Next.js + TypeScript web application
  * `package.json`: Frontend dependencies and build scripts.
  * `tsconfig.json`: Frontend TypeScript compiler configuration.
  * `tailwind.config.js`: Tailwind CSS design token specifications.
  * `.env.example`: Frontend client and OAuth environment template.
  * `src/app/`: Next.js pages, layouts, and route handlers.
  * `src/components/`: Reusable interface components (navigation, data tables, modals, cards).
  * `src/hooks/`: React hooks for asynchronous data retrieval and debounced search.
  * `src/lib/`: API clients, date utilities, and CSV lead file parsers.
  * `src/types/`: Shared TypeScript data models and API response contracts.
  * `tests/`: Component tests (React Testing Library) and Playwright E2E suites.

---

## 4. System Configuration Parameters

| Parameter Key | Category | Description |
|---|---|---|
| `PORT` | Server | Network port for the Express application server. |
| `FRONTEND_URL` | Server | Origin URL for CORS authorization and OAuth redirects. |
| `DATABASE_URL` | Database | PostgreSQL connection string including credentials and database name. |
| `REDIS_HOST` | Redis | Host address for the Redis queue broker. |
| `REDIS_PORT` | Redis | Port for the Redis queue broker. |
| `ELASTICSEARCH_NODE` | Elasticsearch | Host endpoint for the Elasticsearch cluster. |
| `GOOGLE_CLIENT_ID` | Authentication | Google OAuth 2.0 application client identifier. |
| `GOOGLE_CLIENT_SECRET` | Authentication | Google OAuth 2.0 client secret. |
| `GOOGLE_CALLBACK_URL` | Authentication | Authorized redirect URI for Google OAuth callbacks. |
| `SLACK_CLIENT_ID` | Integrations | Slack OAuth application client identifier. |
| `SLACK_CLIENT_SECRET` | Integrations | Slack OAuth application client secret. |
| `SLACK_REDIRECT_URI` | Integrations | Authorized redirect URI for Slack OAuth callbacks. |
| `ETHEREAL_USER` | Email Service | Virtual SMTP authentication username. |
| `ETHEREAL_PASS` | Email Service | Virtual SMTP authentication password. |
| `ETHEREAL_HOST` | Email Service | Virtual SMTP host address. |
| `ETHEREAL_PORT` | Email Service | Virtual SMTP port. |
| `DEFAULT_HOURLY_LIMIT` | Scheduling | Default maximum emails allowed per sender per hour. |
| `MIN_DELAY_SECONDS` | Scheduling | Default throttle interval pause between consecutive email sends. |
