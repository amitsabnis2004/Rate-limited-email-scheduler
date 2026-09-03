# 05 - Frontend Dashboard & UI Specification

## 1. Architectural Overview & Design System

The frontend is implemented using **Next.js (TypeScript)**, utilizing **Tailwind CSS** for layout and design token application. The interface provides a responsive dashboard layout compliant with corporate productivity tool standards, incorporating consistent typography, loading state skeletons, empty states, and feedback notifications.

---

## 2. Component Hierarchy & Organization

* **Application Shell and Routing**:
  * Root Layout: Global theme and authentication session providers.
  * Root Page: Authentication gate redirecting unauthenticated traffic.
  * Dashboard Layout & Page: Main scheduling management console with session protection.
  * Authentication Route Handlers: OAuth callback endpoints.
* **Layout Components**:
  * Navigation Bar: User profile header, Slack connection state, Bull-Board monitor link, and session termination.
  * Tab Navigation: Tab switcher toggling between Scheduled dispatches and Sent logs.
* **Compose & Ingestion Components**:
  * Compose Modal: Campaign creation modal dialog.
  * CSV Dropzone: Drag-and-drop lead intake with inline RFC 5322 extraction and count display.
  * Scheduling Configuration: Input controls for execution start time, inter-send delay, and hourly limit.
* **Data Presentation Components**:
  * Email Table: Standardized tabular view with semantic state badges.
  * Search Bar: Debounced text input connected to backend Elasticsearch queries.
  * Table Pagination: Pagination controls for navigating large record sets.
* **Integration Components**:
  * Slack Connect Card: OAuth connection status controller and trigger.
* **Design System Primitives**:
  * Reusable buttons, dialogs, status badges, and feedback toasts.

---

## 3. Key Views & Operational Workflows

### A. Authentication & Navigation Header
* **Google OAuth**: Industry-standard Google OAuth 2.0 flow verifying user identity.
* **Top Header**:
  * Authenticated user avatar, display name, and email address.
  * **Slack Connection Indicator**: Displays operational state (Connected vs Disconnected) with OAuth trigger.
  * **Queue Monitor Link**: Direct access link routing to the live Bull-Board management console (`/admin/queues`).
  * Sign Out action terminating the session.

### B. Compose & Schedule Modal
The compose workflow enforces client-side validation across the following fields:
1. **Sender Email**: Sender address or alias selection (facilitating testing across multiple senders for per-sender rate-limiting).
2. **Subject**: Required string input.
3. **Body**: Multi-line message body content.
4. **Leads File Intake (CSV / TXT)**:
   * Drag-and-drop file ingestion zone accepting `.csv` and `.txt`.
   * Client-side parsing isolating valid RFC 5322 email patterns.
   * Visual indicator reporting the total quantity of deduplicated valid leads parsed.
5. **Scheduling Parameters**:
   * **Start Time**: Datetime picker specifying execution start (defaults to immediate).
   * **Interval Delay (Seconds)**: Mandatory pause between consecutive transmissions.
   * **Hourly Limit**: Numeric ceiling enforcing hourly delivery quota.
6. **Submission Action**: Dispatches payload to `POST /api/emails/schedule` and triggers confirmation feedback.

### C. Scheduled Emails View
* Data Grid Fields:
  * **Recipient Email Address**
  * **Subject Line**
  * **Scheduled Timestamp** (ISO formatted and relative interval)
  * **Lifecycle Status Badge**: `SCHEDULED` or `RATE_LIMITED_RESCHEDULED`
* **Search Integration**: Debounced search input bound to Elasticsearch (`GET /api/emails/search?status=SCHEDULED&q=...`).
* **Empty State**: Structured placeholder displaying clear prompt to initiate a campaign.
* **Loading State**: Animated skeleton placeholder rows during asynchronous data fetching.

### D. Sent Emails View
* Data Grid Fields:
  * **Recipient Email Address**
  * **Subject Line**
  * **Sent Timestamp**
  * **Status Badge**: `SENT` or `FAILED`
  * **Ethereal Preview Action**: External link opening the simulated message in the Ethereal web interface.
* **Search Integration**: Search input bound to Elasticsearch for sent records.

---

## 4. UI/UX Standards

* **Color System**: High-contrast modern dark palette utilizing Neutral/Slate backgrounds, subtle borders, Violet/Indigo primary actions, and distinct semantic state indicators (Emerald for successful deliveries, Amber for rescheduled states, Rose for failures).
* **Toast System**: Unobtrusive status alerts confirming schedule registration, connection state mutations, and error states.
* **Queue Observability**: Embedded link to Bull-Board providing full operational visibility into Redis queue metrics.
