# ReachInbox - Full-Stack Email Job Scheduler

A distributed email scheduling service and dashboard designed to handle reliable bulk email delivery with precise inter-send delays, persistent scheduling across server restarts, atomic distributed hourly rate limiting, Slack notifications, and full-text search via Elasticsearch.

---

## Current Setup & Running Instructions

### 1. Prerequisites
Ensure you have the following installed:
* **Node.js**: Version `20.0.0` or higher
* **npm**: Version `10.0.0` or higher
* **Docker & Docker Compose**: Installed and running

---

### 2. Start Container Infrastructure
From the repository root, start PostgreSQL, Redis, and Elasticsearch:
```powershell
docker compose up -d
```
Verify that all services are healthy:
```powershell
docker compose ps
```
The services will be available at:
* **PostgreSQL**: `localhost:5432` (`outbox_db`)
* **Redis**: `localhost:6379` (AOF persistence enabled)
* **Elasticsearch**: `http://localhost:9200`

---

### 3. Setup and Run Backend Service

```powershell
# Navigate to the backend directory
cd backend

# Install dependencies
npm install

# Apply database migrations to PostgreSQL
npx prisma migrate dev

# Start development server in watch mode
npm run dev
```

The backend server will boot on `http://localhost:5000`.

---

### 4. Setup and Run Frontend Application

```powershell
# Navigate to the frontend directory
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The frontend dashboard will boot on `http://localhost:3000`.

---

### 5. Verification

#### Health Diagnostic Check (Backend)
Confirm that the backend is live and actively communicating with PostgreSQL, Redis, and Elasticsearch:
```powershell
curl.exe -s http://localhost:5000/api/health
```

#### Live Frontend Check
```powershell
curl.exe -s http://localhost:3000
```

#### Run Automated Tests
```powershell
# Run backend integration tests
npm test --prefix backend

# Run frontend unit tests
npm test --prefix frontend
```

---

## Engineering Documentation

Detailed architectural blueprints and design specifications are maintained in the [`docs/`](docs/) directory:
* [**`docs/01-SYSTEM-ARCHITECTURE.md`**](docs/01-SYSTEM-ARCHITECTURE.md): System architecture and tech stack overview.
* [**`docs/02-QUEUE-AND-SCHEDULER.md`**](docs/02-QUEUE-AND-SCHEDULER.md): Non-cron delayed job architecture and persistence.
* [**`docs/03-RATE-LIMITING-AND-SLACK.md`**](docs/03-RATE-LIMITING-AND-SLACK.md): Distributed atomic rate limiting and Slack alerting.
* [**`docs/04-ELASTICSEARCH-SEARCH.md`**](docs/04-ELASTICSEARCH-SEARCH.md): Elasticsearch schema and search specifications.
* [**`docs/05-FRONTEND-SPEC.md`**](docs/05-FRONTEND-SPEC.md): Frontend design and UI workflows.
* [**`docs/06-ROADMAP-AND-VERIFICATION.md`**](docs/06-ROADMAP-AND-VERIFICATION.md): Phased roadmap and verification protocols.
* [**`docs/07-ENGINEERING-ENHANCEMENTS.md`**](docs/07-ENGINEERING-ENHANCEMENTS.md): Catalog of production hardening decisions.
