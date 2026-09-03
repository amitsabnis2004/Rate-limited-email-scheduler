# 06 - Implementation Roadmap & Verification Guide

## 1. Phased Implementation Roadmap

### Phase 1: Infrastructure & Project Scaffolding
- [ ] Define `docker-compose.yml` orchestrating PostgreSQL, Redis, and Elasticsearch.
- [ ] Initialize Node.js TypeScript Express backend application.
- [ ] Configure Prisma ORM with relational models: `User`, `Campaign`, `Email`, `SlackIntegration`.
- [ ] Initialize Next.js 14 frontend application with Tailwind CSS and TypeScript.
- [ ] Configure test runners and environments: Vitest/Jest, React Testing Library, and Playwright.

### Phase 2: Core Queue, Scheduler & Mailer
- [ ] Configure BullMQ client connection with persistent Redis storage.
- [ ] Implement Ethereal SMTP transporter utilizing Nodemailer.
- [ ] Implement batch scheduling producer endpoint (`POST /api/emails/schedule`):
  - Staggered delay computation (`baseTime + index * delaySec`).
  - Idempotent job registration (`jobId = email.id`).
- [ ] Implement BullMQ worker to consume jobs and process email dispatches.
- [ ] Mount Bull-Board administrative UI at `/admin/queues`.
- [ ] Author unit and integration tests for scheduling algorithms and queue transitions.

### Phase 3: Rate Limiting & Slack Integration
- [ ] Implement distributed hourly counter in Redis (`ratelimit:{sender}:{hour}`).
- [ ] Implement non-destructive job rescheduling upon limit saturation (`job.moveToDelayed()` targeting the next hour window).
- [ ] Build Slack OAuth 2.0 flow (`/api/slack/authorize` and `/api/slack/callback`).
- [ ] Build Slack notification service triggering real-time alerts upon rate-limit events.
- [ ] Author unit and integration tests verifying rate-limit thresholding, window rollover, and alert dispatches.

### Phase 4: Elasticsearch Search Integration
- [ ] Initialize Elasticsearch client and configure index mappings for `emails_index`.
- [ ] Implement bulk indexing of email records upon schedule ingestion.
- [ ] Implement transactional index status updates upon job completion or deferral.
- [ ] Expose `GET /api/emails/search` endpoint supporting multi-match text querying.
- [ ] Author integration tests verifying document indexing, state mutations, and query accuracy.

### Phase 5: Frontend Dashboard & Component Engineering
- [ ] Implement Google OAuth authentication session handling.
- [ ] Construct primary dashboard layout featuring user header, status indicators, and logout.
- [ ] Construct Compose Modal featuring drag-and-drop CSV lead ingestion and inline email validation.
- [ ] Construct Scheduled and Sent data tables with pagination, debounced Elasticsearch search, and skeleton loading states.
- [ ] Author component tests verifying render states, user inputs, error boundaries, and empty states.

### Phase 6: End-to-End Testing, Polish & Demonstration Recording
- [ ] Implement comprehensive End-to-End (E2E) suites via Playwright covering complete user journeys.
- [ ] Execute server restart resilience verification (process kill and reinitialization).
- [ ] Validate distributed rate-limiting deferral under bulk load.
- [ ] Produce evaluation demo video (under 5 minutes) covering core assessment requirements.

---

## 2. Automated Testing Strategy

The test architecture is structured across four validation layers: Unit Testing, Component Testing, Integration Testing, and End-to-End (E2E) Testing.

### A. Unit Testing
* **Test Framework**: Vitest / Jest
* **Scope**: Isolated business logic, pure functions, and mathematical calculations without external service dependencies.
* **Core Backend Test Targets**:
  * Staggered Delay Calculation: Asserts that given $N$ leads and an interval of $S$ seconds, target epochs are spaced identically with zero drift.
  * Window Key Generation: Asserts that Redis keys format correctly to UTC hourly windows across month and year boundaries.
  * Lead Ingestion Validator: Asserts RFC 5322 compliance, trims whitespace, discards malformed strings, and deduplicates identical addresses.
  * Next Hour Offset Algorithm: Asserts that delay offset calculation correctly computes remaining milliseconds until the next UTC hour with safety jitter.
* **Core Frontend Test Targets**:
  * CSV and Text Lead Extractor: Asserts correct parsing of comma-separated, newline-delimited, and tab-delimited lead files.
  * Date/Time Formatting Utilities: Asserts accurate relative and absolute timestamp representations.

### B. Component Testing
* **Test Framework**: React Testing Library + Vitest
* **Scope**: UI components isolated from the backend, testing user interaction, state transitions, accessibility, and visual states.
* **Core Component Targets**:
  * `ComposeModal`:
    * Asserts required field validation (subject, body, leads).
    * Asserts submit button remains disabled until valid inputs exist.
    * Asserts scheduling parameter defaults populate correctly.
  * `CsvDropzone`:
    * Asserts file drop event triggers parser.
    * Asserts detected count badge renders accurate counts.
    * Asserts invalid file formats display appropriate validation errors.
  * `EmailTable`:
    * Asserts rendering of data rows, column headers, and semantic status badges.
    * Asserts skeleton loading rows render during data retrieval states.
    * Asserts dedicated empty state displays when the dataset contains zero records.
  * `EmailSearchBar`:
    * Asserts debounced invocation occurs only after input stabilization (e.g. 300ms pause).
  * `SlackConnectCard`:
    * Asserts connected versus disconnected visual indicators based on tenant state props.

### C. Integration Testing
* **Test Framework**: Supertest + Vitest with Redis and PostgreSQL test instances.
* **Scope**: Inter-module workflows verifying database transactions, queue operations, and external service contracts.
* **Core Integration Targets**:
  * Batch Schedule API (`POST /api/emails/schedule`):
    * Verifies that valid requests persist relational records in PostgreSQL and simultaneously enqueue delayed jobs in Redis with matching identifiers.
    * Verifies that duplicate submissions with identical job identifiers are rejected by idempotency guards.
  * Rate-Limiter Engine:
    * Verifies that successive increments in Redis trigger the Slack notification service precisely once when breaching threshold.
    * Verifies that excess jobs receive delayed state mutations and update database statuses to `RATE_LIMITED_RESCHEDULED`.
  * Search API (`GET /api/emails/search`):
    * Verifies that queries return indexed documents matching search criteria filtered by authenticated tenant.
  * Slack OAuth Callback (`GET /api/slack/callback`):
    * Verifies that state token validation prevents cross-site request forgery and persists credentials on successful token exchange.

### D. End-to-End (E2E) Testing
* **Test Framework**: Playwright
* **Scope**: Automated browser-driven validation across the full application stack running against local containers.
* **Core E2E User Journeys**:
  * Journey 1 - Campaign Scheduling Flow:
    1. Browser authenticates via mock OAuth provider session.
    2. User navigates to dashboard and opens Compose Modal.
    3. User uploads sample CSV leads file and inputs subject and body.
    4. User schedules campaign with a 2-second interval.
    5. Test asserts modal closes and newly scheduled records appear in the Scheduled tab.
  * Journey 2 - Queue Execution & Delivery:
    1. Test monitors queue execution as jobs become runnable.
    2. Scheduled records transition to the Sent tab with `SENT` status badges.
    3. Test clicks Ethereal preview link and asserts successful mail preview page rendering.
  * Journey 3 - Search Filtering:
    1. User enters recipient keyword in the search bar.
    2. Test asserts table updates dynamically to display only matching rows.
  * Journey 4 - Rate-Limit Saturation:
    1. Campaign is scheduled with hourly limit set below total lead count.
    2. Test asserts dispatches pause after limit exhaustion and status indicators update to show rescheduled state.

---

## 3. Manual Verification & System Resilience Protocols

### Protocol 1: Server Restart Resilience (Critical Assessment Criterion)
1. Schedule a batch of 20 emails with execution scheduled 2 minutes in the future.
2. Forcefully terminate the backend worker process (`Ctrl+C` or `kill -9`).
3. Maintain server offline state for 60 seconds.
4. Reinitialize the backend process (`npm run dev`).
5. Verify:
   - Zero job records are dropped or duplicated.
   - Upon arriving at the target timestamp, the worker resumes execution directly from Redis state.
   - All dispatches complete with idempotency intact.

### Protocol 2: Distributed Rate Limiting & Slack Alerting
1. Authorize Slack workspace via the **Connect Slack** interface.
2. Schedule a batch of 10 emails with `hourlyLimit = 3`.
3. Verify worker dispatches the first 3 emails successfully.
4. On the 4th dispatch attempt:
   - Redis counter identifies limit saturation ($4 > 3$).
   - A real-time notification is delivered to the designated Slack channel.
   - The job is automatically deferred to the subsequent hour window via `moveToDelayed`.
   - Record status in dashboard transitions to `RATE_LIMITED_RESCHEDULED`.

---

## 4. Demonstration Video Script (5-Minute Evaluation)

| Time Window | Topic | Demonstration Steps |
|---|---|---|
| **0:00 - 0:45** | **Identity & Setup** | Log in via Google OAuth; display user profile and Slack integration status. |
| **0:45 - 1:45** | **Compose & Ingestion** | Upload lead CSV; confirm lead extraction count; configure scheduling and submit. |
| **1:45 - 2:45** | **Queue Observability** | Review Scheduled table; switch to live Bull-Board UI displaying delayed queue state. |
| **2:45 - 3:45** | **Process Kill & Recovery** | Queue future jobs; terminate backend process; restart server; confirm seamless execution without duplicate transmissions. |
| **3:45 - 4:45** | **Rate Limiting & Slack Notification** | Trigger rate limit threshold; display real-time Slack message arrival; verify job deferral into next hour. |
| **4:45 - 5:00** | **Automated Tests & Summary** | Display passing test suite execution summary (Unit, Component, E2E) and conclude. |
