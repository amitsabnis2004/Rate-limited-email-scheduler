# ReachInbox Email Scheduler - Frontend Web Application

The client dashboard application for the ReachInbox Email Scheduler, built with Next.js 16 (App Router), TypeScript, and Tailwind CSS matching the Figma design specifications.

---

## 1. Prerequisites

Ensure the following tools are installed and operational:
* **Node.js**: Version `20.0.0` or higher
* **npm**: Version `10.0.0` or higher
* **Backend API**: Running on `http://localhost:5000`

---

## 2. Setup & Configuration

### Step 1: Configure Environment Variables
Create or update `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_BULL_BOARD_URL=http://localhost:5000/admin/queues

# Google OAuth 2.0 Credentials (NextAuth)
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret
NEXTAUTH_SECRET=your_random_32_character_jwt_secret
NEXTAUTH_URL=http://localhost:3000
```

> **Google Cloud Console Settings**:
> * Authorized JavaScript origins: `http://localhost:3000`
> * Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google`

### Step 2: Install Dependencies
```powershell
npm install
```

### Step 3: Start Development Server
```powershell
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to access the dashboard.
Open [http://localhost:3000/login](http://localhost:3000/login) to access the login page.

---

## 3. UI Features & Design Specifications (Figma 1:1)

* **Login Screen (`/login`)**:
  * Clean white card with "Login" heading.
  * Real **"Login with Google"** button with multi-colored Google logo and mint background.
  * Form inputs for email ID and password with solid green **"Login"** action.
* **Dashboard Shell (`/`)**:
  * Stylized **`ONB`** logo at top left.
  * User profile card with avatar, name, and dropdown menu (Logout, Slack Connect, Bull-Board monitor).
  * Green-bordered pill **"Compose"** button.
  * **CORE Menu**: "Scheduled" and "Sent" tabs with live count badges and active mint pill states.
  * Top pill **SearchBar** with 300ms debouncing connected to Elasticsearch (`/api/emails/search`), filter icon, and refresh button.
* **Data List Views**:
  * **Scheduled**: Recipient name, peach/orange badge with clock icon (`Tue 9:15:12 AM`), bold subject, body snippet, star action.
  * **Sent**: Recipient name, gray badge (`Sent`), bold subject, body snippet, star action.
* **Compose Modal**:
  * Back arrow $\leftarrow$, attachment paperclip with counter badge, clock scheduling trigger, and green **"Send" / "Send Later"** button.
  * `To` field with **`↑ Upload List`** action supporting drag-and-drop CSV/TXT file parsing with email chips and overflow counter (`+4`).
  * `Delay between 2 emails` and `Hourly Limit` numeric input controls.
  * Rich text editing toolbar and canvas.
  * Floating **"Send Later"** popover with datetime-local picker and quick presets ("Tomorrow", "Tomorrow, 10:00 AM", etc.).
* **Email Preview Detail Screen**:
  * Header with subject, back button, star, archive, and trash actions.
  * Sender avatar with initial, address, `to me ∨`, and timestamp.
  * Formatted body content, attachment cards, and direct link to live **Ethereal Preview URL**.

---

## 4. Verification & Testing

### Automated Test Suite
```powershell
npm test
```
All 14 tests across 4 test suites will execute verifying:
* `tests/parseLeads.test.ts`: RFC 5322 extraction, CSV parsing, deduplication.
* `tests/EmailList.test.tsx`: Scheduled & Sent rows, badges, empty states, click triggers.
* `tests/SearchBar.test.tsx`: 300ms debounced Elasticsearch query dispatching.
* `tests/ComposeModal.test.tsx`: Manual lead addition, form field validation, and submission.

### Type Checking
```powershell
npm run typecheck
```

---

## 5. Current Project Structure

```
frontend/
├── src/
│   ├── app/
│   │   ├── api/auth/[...nextauth]/
│   │   │   └── route.ts           # NextAuth Google & Credentials route handler
│   │   ├── login/
│   │   │   └── page.tsx           # Figma-accurate Login page
│   │   ├── layout.tsx             # Root layout and SessionProvider wrapper
│   │   ├── page.tsx               # Main Dashboard coordinator page
│   │   └── globals.css            # Tailwind design tokens matching Figma
│   ├── components/
│   │   ├── compose/
│   │   │   ├── ComposeModal.tsx   # Compose form, upload list, and rich text canvas
│   │   │   └── SendLaterPopover.tsx # Schedule popover with presets
│   │   ├── dashboard/
│   │   │   ├── EmailList.tsx      # Gmail-style list with status badges
│   │   │   ├── EmailPreview.tsx   # Detail view with attachments and Ethereal preview link
│   │   │   └── SearchBar.tsx      # Debounced search bar with filter and refresh
│   │   ├── layout/
│   │   │   └── Sidebar.tsx        # ONB logo, user card, Compose pill, CORE tabs
│   │   └── providers/
│   │       └── SessionProvider.tsx # NextAuth client session provider
│   ├── lib/
│   │   ├── api.ts                 # Preconfigured Axios client
│   │   └── parseLeads.ts          # RFC 5322 regex validation & CSV file parser
│   └── types/
│       └── index.ts               # Shared TypeScript interfaces
├── tests/
│   ├── parseLeads.test.ts         # Unit tests for lead extraction
│   ├── EmailList.test.tsx         # Component tests for EmailList
│   ├── SearchBar.test.tsx         # Component tests for SearchBar
│   └── ComposeModal.test.tsx      # Component tests for ComposeModal
├── .env.example / .env.local      # Environment configurations
├── Dockerfile / .dockerignore     # Container build definitions
├── package.json                   # Dependencies and scripts
├── tsconfig.json                  # Strict TypeScript configuration
└── vitest.config.ts               # Vitest runner configuration
```
