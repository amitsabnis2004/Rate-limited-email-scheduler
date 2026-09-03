# 03 - Rate Limiting & Slack Integration

## 1. Requirements & Operational Constraints

1. **Hourly Rate Limit Enforcement**: Enforce a strict ceiling on outgoing dispatches per hour (configurable globally and per-sender/tenant).
2. **Distributed Concurrency Safety**: Coordinate rate limits across distributed worker instances using atomic Redis counters rather than process-local memory.
3. **Lossless Job Rescheduling**: Under rate-limit saturation, jobs must **never be discarded, failed, or dropped**. Excess jobs must be deterministically rescheduled to the subsequent hour window while maintaining execution order.
4. **Slack OAuth Integration**:
   * Client-facing "Connect Slack" authorization flow.
   * Secure OAuth 2.0 flow acquiring `chat:write` and incoming webhook capabilities.
   * Encrypted persistence of tokens, channels, and team metadata.
5. **Real-Time Alert Dispatching**:
   * Upon the initial rate-limit violation for a sender within an hourly window, an alert notification is dispatched to the tenant's designated Slack channel.
   * If Slack is disconnected or unconfigured, rate-limiting continues without process interruption or errors.

---

## 2. Distributed Rate Limiting via Redis

### Key Design
* Key Structure: `ratelimit:{senderEmail}:{YYYY-MM-DD-HH}`
* Key TTL: 7200 seconds (2 hours) to permit auditability while ensuring automatic cleanup.

### Algorithm Flowchart
```
Job Picked Up by Worker
          │
          ▼
Generate Current Hour Window Key: ratelimit:sender@domain.com:2026-09-03-14
          │
          ▼
Execute Atomic INCR in Redis
          │
          ├── If count == 1 ──► Set EXPIRE = 7200s
          │
          ▼
Evaluate: Is count > hourlyLimit?
   ├── TRUE (Limit Exceeded):
   │    ├── If count == hourlyLimit + 1:
   │    │    └── Dispatch Real-Time Slack Alert Notification
   │    │
   │    ├── Compute remaining milliseconds until next hour window:
   │    │    msUntilNextHour = (NextHourTimestamp - CurrentTime) + Jitter
   │    │
   │    ├── Reschedule Job:
   │    │    Move job to delayed state targeting NextHourTimestamp
   │    │
   │    ├── Persist Database Status: 'RATE_LIMITED_RESCHEDULED'
   │    └── Terminate job execution without sending email
   │
   └── FALSE (Within Limit):
        └── Proceed to dispatch email via Ethereal SMTP
```

### Rate Limiting Evaluation Steps
1. **Window Identification**: Construct the Redis key incorporating sender address and current UTC date/hour.
2. **Atomic Counter Increment**: Issue an atomic increment operation. If the resulting value is 1, set the key expiration to 7200 seconds.
3. **Threshold Check**:
   * If the counter does not exceed the designated hourly limit, permit execution.
   * If the counter exceeds the hourly limit:
     * When the counter equals `hourlyLimit + 1` (the first overflow in this window), trigger the Slack alert dispatch routine.
     * Calculate the timestamp for the beginning of the next hour window plus a small buffer interval.
     * Defer the job in BullMQ to that calculated timestamp.
     * Transition the database record and search index status to `RATE_LIMITED_RESCHEDULED`.
     * Terminate the worker execution cleanly without delivering the email.

---

## 3. Slack OAuth & Notification Integration

### A. OAuth 2.0 Authorization Sequence
1. **Client Initiation**: The user initiates authorization by clicking "Connect Slack" in the dashboard.
2. **Authorization Redirect**: The application directs the browser to Slack's authorization endpoint requesting `chat:write` and `incoming-webhook` scopes, passing the user identifier in an authenticated `state` parameter.
3. **Callback Processing**: Slack redirects to the backend callback endpoint with an authorization code and verified state.
4. **Token Exchange**: The backend exchanges the authorization code with Slack's token service for access tokens, incoming webhook URLs, and channel identifiers.
5. **Persistence**: The resulting credentials and webhook configurations are stored in the database relational store associated with the tenant.

### B. Fault-Tolerant Disconnect and Reconnect Handling
* **Graceful Degradation**: When a rate-limit event occurs, the alerting service verifies if active Slack credentials exist for the tenant. If no active integration exists, the system logs the omission and continues normal scheduling without throwing exceptions or interrupting execution.
* **Dynamic Reconnection**: Upon subsequent connection by the user, newly stored tokens are immediately utilized on subsequent rate-limit events without requiring server reboot.

### C. Alert Notification Content Specification
The notification message sent to Slack contains:
* **Event Header**: Rate Limit Exceeded Notice
* **Sender Identity**: Originating sender email address
* **Configured Threshold**: Hourly ceiling value
* **Timestamp**: Exact UTC time of the threshold breach
* **Remediation Status**: Confirmation that subsequent jobs have been automatically deferred to the next hourly window
