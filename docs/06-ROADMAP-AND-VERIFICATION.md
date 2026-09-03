# 06 - Implementation Roadmap & Verification Guide

## 1. Phased Implementation Roadmap

### Phase 1: Infrastructure & Project Scaffolding
- [ ] Define `docker-compose.yml` orchestrating PostgreSQL, Redis, and Elasticsearch.
- [ ] Initialize Node.js TypeScript Express backend application.
- [ ] Configure Prisma ORM with relational models: `User`, `Campaign`, `Email`, `SlackIntegration`.
- [ ] Initialize Next.js 14 frontend application with Tailwind CSS and TypeScript.

### Phase 2: Core Queue, Scheduler & Mailer
- [ ] Configure BullMQ client connection with persistent Redis storage.
- [ ] Implement Ethereal SMTP transporter utilizing Nodemailer.
- [ ] Implement batch scheduling producer endpoint (`POST /api/emails/schedule`):
  - Staggered delay computation (`baseTime + index * delaySec`).
  - Idempotent job registration (`jobId = email.id`).
- [ ] Implement BullMQ worker to consume jobs and process email dispatches.
- [ ] Mount Bull-Board administrative UI at `/admin/queues`.

### Phase 3: Rate Limiting & Slack Integration
- [ ] Implement distributed hourly counter in Redis (`ratelimit:{sender}:{hour}`).
- [ ] Implement non-destructive job rescheduling upon limit saturation (`job.moveToDelayed()` targeting the next hour window).
- [ ] Build Slack OAuth 2.0 flow (`/api/slack/authorize` and `/api/slack/callback`).
- [ ] Build Slack notification service triggering real-time alerts upon rate-limit events.

### Phase 4: Elasticsearch Search Integration
- [ ] Initialize Elasticsearch client and configure index mappings for `emails_index`.
- [ ] Implement bulk indexing of email records upon schedule ingestion.
- [ ] Implement transactional index status updates upon job completion or deferral.
- [ ] Expose `GET /api/emails/search` endpoint supporting multi-match text querying.

### Phase 5: Frontend Dashboard & Google OAuth
- [ ] Implement Google OAuth authentication session handling.
- [ ] Construct primary dashboard layout featuring user header, status indicators, and logout.
- [ ] Construct Compose Modal featuring drag-and-drop CSV lead ingestion and inline email validation.
- [ ] Construct Scheduled and Sent data tables with pagination, debounced Elasticsearch search, and skeleton loading states.

### Phase 6: Verification, Optimization & Demonstration Recording
- [ ] Execute server restart resilience testing (process kill and reinitialization).
- [ ] Validate distributed rate-limiting deferral under bulk load.
- [ ] Produce evaluation demo video (under 5 minutes) covering core assessment requirements.

---

## 2. Verification & Testing Protocols

### Protocol 1: Scheduling & Interval Staggering
1. Access dashboard and trigger the **Compose New Email** action.
2. Ingest a lead list of 10 recipients; configure interval delay to 3 seconds with immediate start.
3. Access Bull-Board at `http://localhost:5000/admin/queues`.
4. Validate jobs transitioning from Delayed to Active to Completed spaced by exactly 3 seconds.
5. Verify test delivery URLs generated for each dispatched email via Ethereal.

### Protocol 2: Server Restart Resilience (Critical Assessment Criterion)
1. Schedule a batch of 20 emails with execution scheduled 2 minutes in the future.
2. Forcefully terminate the backend worker process (`Ctrl+C` or `kill -9`).
3. Maintain server offline state for 60 seconds.
4. Reinitialize the backend process (`npm run dev`).
5. Verify:
   - Zero job records are dropped or duplicated.
   - Upon arriving at the target timestamp, the worker resumes execution directly from Redis state.
   - All dispatches complete with idempotency intact.

### Protocol 3: Distributed Rate Limiting & Slack Alerting
1. Authorize Slack workspace via the **Connect Slack** interface.
2. Schedule a batch of 10 emails with `hourlyLimit = 3`.
3. Verify worker dispatches the first 3 emails successfully.
4. On the 4th dispatch attempt:
   - Redis counter identifies limit saturation ($4 > 3$).
   - A real-time notification is delivered to the designated Slack channel.
   - The job is automatically deferred to the subsequent hour window via `moveToDelayed`.
   - Record status in dashboard transitions to `RATE_LIMITED_RESCHEDULED`.

### Protocol 4: Elasticsearch Search Latency & Accuracy
1. Navigate between Scheduled and Sent tabs.
2. Input partial search tokens (e.g. domain, recipient prefix, subject substring) into the search bar.
3. Verify that results filter instantaneously via backend Elasticsearch multi-match queries.

---

## 3. Demonstration Video Script (5-Minute Evaluation)

| Time Window | Topic | Demonstration Steps |
|---|---|---|
| **0:00 - 0:45** | **Identity & Setup** | Log in via Google OAuth; display user profile and Slack integration status. |
| **0:45 - 1:45** | **Compose & Ingestion** | Upload lead CSV; confirm lead extraction count; configure scheduling and submit. |
| **1:45 - 2:45** | **Queue Observability** | Review Scheduled table; switch to live Bull-Board UI displaying delayed queue state. |
| **2:45 - 3:45** | **Process Kill & Recovery** | Queue future jobs; terminate backend process; restart server; confirm seamless execution without duplicate transmissions. |
| **3:45 - 4:45** | **Rate Limiting & Slack Notification** | Trigger rate limit threshold; display real-time Slack message arrival; verify job deferral into next hour. |
| **4:45 - 5:00** | **Elasticsearch & Conclusion** | Demonstrate sub-second search filtering across records; summarize architectural highlights. |
