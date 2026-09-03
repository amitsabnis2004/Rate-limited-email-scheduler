# 04 - Elasticsearch Indexing & Search

## 1. Architectural Objective

To satisfy high-throughput search and low-latency filtering requirements across large volumes of lead contacts, the system integrates an Elasticsearch cluster that operates in synchronization with the primary PostgreSQL relational database.

All scheduled and dispatched email events are indexed to facilitate full-text fuzzy querying across recipient addresses, subject headers, and body content without placing computational query strain on the relational database.

---

## 2. Elasticsearch Index Schema Specification

The index `emails_index` maintains the following field definitions:

| Field Name | Elasticsearch Data Type | Purpose & Indexing Strategy |
|---|---|---|
| `id` | `keyword` | Unique document identifier, matching primary relational `email.id`. |
| `userId` | `keyword` | Tenant isolation filter; strictly matched on every query. |
| `campaignId` | `keyword` | Associated campaign identifier for aggregation and batch grouping. |
| `recipientEmail` | `text` with `keyword` sub-field | Full-text tokenized for partial search, plus keyword for exact matching. Highest search boost (`^3`). |
| `subject` | `text` | Analyzed text field for subject line search. High search boost (`^2`). |
| `body` | `text` | Analyzed text field for searching email message contents. Standard search weight. |
| `status` | `keyword` | Exact lifecycle state (`SCHEDULED`, `SENT`, `FAILED`, `RATE_LIMITED_RESCHEDULED`). |
| `scheduledAt` | `date` | Timestamp used for ordering scheduled records chronologically ascending. |
| `sentAt` | `date` | Timestamp used for ordering sent records chronologically descending. |
| `createdAt` | `date` | Audit creation timestamp. |

---

## 3. Data Synchronization Lifecycle

### A. Bulk Indexing upon Scheduling (Producer)
When a batch of emails is accepted by the scheduling API:
1. Relational records are committed in PostgreSQL.
2. An array of index operations is constructed containing document identifiers, recipient metadata, message content, and initial `SCHEDULED` status.
3. The array is submitted to Elasticsearch via the bulk API to ensure index synchronization in a single network round-trip.

### B. Transactional State Updates (Worker)
When the BullMQ worker completes an action:
1. **On Successful Dispatch**: The worker updates the Elasticsearch document by `id`, setting `status` to `SENT` and stamping `sentAt` with the completion timestamp.
2. **On Failure**: If transmission encounters a fatal SMTP error, the document is updated with `status` set to `FAILED`.
3. **On Rate-Limit Breach**: If the job is deferred due to hourly limit exhaustion, the document is updated with `status` set to `RATE_LIMITED_RESCHEDULED` and `scheduledAt` adjusted to the deferred window.

---

## 4. Search API Specification

### Endpoint Contract: `GET /api/emails/search`

#### Request Parameters
* `q` (string, optional): Search query text evaluated against `recipientEmail`, `subject`, and `body`.
* `status` (string, optional): Filter constraint (`SCHEDULED` or `SENT`).
* `page` (integer, optional, default: 1): Page offset for pagination.
* `limit` (integer, optional, default: 20): Result set size limit per page.

#### Query Execution Strategy
* **Tenant Isolation**: An immutable mandatory filter ensures queries match only documents belonging to the authenticated `userId`.
* **Status Filter**: When specified, an exact match filter isolates records by current lifecycle status.
* **Full-Text Matching**:
  * Evaluated across `recipientEmail`, `subject`, and `body`.
  * Weighted field boosting: recipient address is given priority, followed by subject, and then email body.
  * Fuzzy matching enabled to accommodate minor typographical errors.
* **Deterministic Sorting**:
  * For sent emails: ordered by `sentAt` descending (most recent first).
  * For scheduled emails: ordered by `scheduledAt` ascending (next upcoming first).
* **Response Structure**: Returns total hit count, page metadata, and serialized source documents.
