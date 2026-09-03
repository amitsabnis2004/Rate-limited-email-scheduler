# ReachInbox Email Scheduler - Frontend Web Application

The client dashboard application for the ReachInbox Email Scheduler, built with Next.js 16 (App Router), TypeScript, and Tailwind CSS.

---

## 1. Prerequisites

Ensure the following tools are installed and operational:
* **Node.js**: Version `20.0.0` or higher
* **npm**: Version `10.0.0` or higher
* **Backend API**: Running on `http://localhost:5000` (refer to the backend setup guide)

---

## 2. Setup & Running Instructions

### Step 1: Configure Environment Variables
Ensure the local `.env.local` configuration file exists:
```powershell
cp .env.example .env.local
```
Default configuration values:
* `NEXT_PUBLIC_API_URL`: `http://localhost:5000/api`
* `NEXT_PUBLIC_BULL_BOARD_URL`: `http://localhost:5000/admin/queues`

### Step 2: Install Dependencies
```powershell
npm install
```

### Step 3: Start Development Server
Launch the development server:
```powershell
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser to access the dashboard console.

---

## 3. Available Scripts

* `npm run dev`: Starts the Next.js development server on `http://localhost:3000`.
* `npm run build`: Compiles and optimizes the application for production.
* `npm start`: Starts the compiled Next.js production server.
* `npm run typecheck`: Runs `tsc --noEmit` to validate TypeScript types.
* `npm test`: Executes the Vitest unit and component test suite.
* `npm run lint`: Runs ESLint code quality checks.

---

## 4. Verification & Testing

### Automated Test Suite
Run the automated lead parser and utility tests:
```powershell
npm test
```
All unit tests in `tests/parseLeads.test.ts` will execute verifying:
* Comma, tab, and newline lead extraction
* RFC 5322 regex validation
* Case normalization and address deduplication
* Malformed input handling

### Type Checking & Production Build
```powershell
# Validate types
npm run typecheck

# Verify production build
npm run build
```

---

## 5. Current Project Structure

```
frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx             # Root layout and theme wrapper
│   │   ├── page.tsx               # ReachInbox Email Dispatch Console shell
│   │   └── globals.css            # Tailwind design token definitions
│   ├── components/
│   │   ├── layout/
│   │   │   └── Navbar.tsx         # Header with branding and live Queue Monitor link
│   │   └── ui/
│   │       └── Button.tsx         # Reusable button primitive (primary, secondary, ghost, loading)
│   ├── lib/
│   │   ├── api.ts                 # Preconfigured Axios client with baseURL
│   │   └── parseLeads.ts          # RFC 5322 regex validation & CSV extractor
│   └── types/
│       └── index.ts               # Shared TypeScript interfaces (EmailRecord, CampaignRecord, SchedulePayload)
├── tests/
│   └── parseLeads.test.ts         # Vitest unit tests for lead extraction
├── .env.example / .env.local      # Environment configurations
├── Dockerfile / .dockerignore     # Container build definitions
├── package.json                   # Dependencies and scripts
├── tsconfig.json                  # Strict TypeScript configuration
└── vitest.config.ts               # Vitest runner configuration
```
