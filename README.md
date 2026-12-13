# EventPass — Event Ticket Booking System

A full-stack Event Ticket Booking System built with **Node.js, TypeScript, Express, PostgreSQL, Prisma ORM, JWT, Zod, Jest + Supertest** on the backend, and **React (Vite), TypeScript, Tailwind CSS, React Router, Vitest + React Testing Library** on the frontend.

Developed using strict **Red-Green-Refactor Test-Driven Development (TDD)**, **SOLID** principles, and **database-level concurrency safety**.

---

## Live Demo

- **Frontend (Vercel):** https://event-ticket-booking-system-tau-nine.vercel.app/
- **Backend API (Render):** https://event-ticket-booking-system-z626.onrender.com
- **Demo Admin Credentials:** `admin@eventbooking.local` / `Admin@12345`

---

## Features

- **Authentication & RBAC:** User registration, login, `bcryptjs` password hashing, JWT authentication, and role-based access control (`USER` vs `ADMIN`).
- **Events Management (Admin):** Create, edit, and delete events (with unique `eventCode` enforcement), plus `add-seats` capacity management.
- **Upcoming Events & Multi-Criteria Search:** Browse upcoming events (`dateTime > now`) and filter by `name` (partial, case-insensitive), `venue`, `category`, `startDate`/`endDate`, and `minPrice`/`maxPrice`.
- **Transactional Ticket Booking & Cancellation:**
  - Book tickets with live total calculation and automatic seat decrement.
  - Prevents booking past events, non-integer/non-positive quantities, or exceeding `seatsAvailable`.
  - View personal bookings (`My Bookings`) with event details and status badges (`CONFIRMED` / `CANCELLED`).
  - Cancel `CONFIRMED` bookings before the event starts and atomically restore seats.
- **Responsive UI & Theme Toggle:** Tailwind CSS SPA with persistent Light/Dark mode toggle and custom SVG favicon.
- **CI Pipeline:** GitHub Actions workflow running backend typecheck, ESLint, Jest integration tests (with a PostgreSQL 16 service container), and frontend production build.

---

## Architecture Decisions

### SOLID Layered Backend Architecture

The backend enforces strict separation of concerns:

```text
routes -> controllers -> services -> repositories (interfaces + Prisma)
   + middlewares (auth, validation, centralized errorHandler)
   + validators (Zod schemas)
```

- **Routes (`src/routes/`):** Wire HTTP paths, authentication/role middlewares, and Zod validation middlewares to controller methods.
- **Controllers (`src/controllers/`):** Parse validated HTTP inputs/params and return HTTP responses. Controllers **never** contain business logic or call Prisma directly.
- **Services (`src/services/`):** Encapsulate business rules (duplicate `eventCode` checks, existence checks, password hashing, JWT signing) and depend on repository **interfaces** (`IUserRepository`, `IEventRepository`, `IBookingRepository`) via constructor injection (Dependency Inversion Principle).
- **Repositories (`src/repositories/`):** Implement data access using Prisma ORM.
- **Centralized Error Handling (`src/errors/AppError.ts`, `src/middlewares/errorHandler.ts`):** Maps `AppError`, `ZodError` (`400`), and Prisma errors (`P2002` -> `409`, `P2025` -> `404`) into consistent JSON `{ message, details? }` responses.

### Concurrency Safety for Booking & Cancellation

Ticket booking and cancellation run inside `prisma.$transaction` using **atomic conditional updates (`updateMany`)**:

- **Booking:** Inside a transaction, `tx.event.updateMany` updates `seatsAvailable` (`{ decrement: tickets }`) **only** where `id = eventId`, `seatsAvailable >= tickets`, and `dateTime > now`. If `count === 0`, the transaction aborts with `400 Not enough seats available`, preventing overselling under concurrent requests.
- **Cancellation:** Inside a transaction, `tx.booking.updateMany` transitions `status` from `CONFIRMED` to `CANCELLED` **only** where `id = bookingId`, `userId = currentUserId`, and `status = CONFIRMED`. Only if `count === 1` are the tickets incremented back onto `event.seatsAvailable`, preventing double-cancellation or double-restoring seats.

---

## Local Setup

### Prerequisites

- Node.js `>= 20`
- PostgreSQL (local or Neon) with separate databases for development and integration testing

### 1. Backend Setup

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and configure your values:

```env
PORT=4000
DATABASE_URL="postgresql://postgres:<password>@localhost:5432/event_booking_dev?schema=public"
TEST_DATABASE_URL="postgresql://postgres:<password>@localhost:5432/event_booking_test?schema=public"
JWT_SECRET="replace-with-a-strong-secret-key"
JWT_EXPIRES_IN="1d"
CORS_ORIGIN="http://localhost:5173"
```

Push the Prisma schema (or run migrations) and seed the default Admin user + sample events:

```bash
npx prisma db push
npx prisma db seed
```

Start the backend development server:

```bash
npm run dev
```

Run backend checks and integration tests (against `TEST_DATABASE_URL`):

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:coverage
```

### 2. Frontend Setup

```bash
cd frontend
npm install
```

Start the Vite dev server (proxies `/api` to `http://localhost:4000`):

```bash
npm run dev
```

Run frontend tests and production build:

```bash
npm test
npm run build
```

---

## API Endpoints

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register a new `USER` and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Authenticated | Get current user profile |
| `GET` | `/api/auth/admin` | `ADMIN` | Admin role verification endpoint |
| `GET` | `/api/events` | Public | List all upcoming events (`dateTime > now`) |
| `GET` | `/api/events/search` | Public | Multi-criteria event search (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`) |
| `GET` | `/api/events/:id` | Public | Get event details by ID |
| `POST` | `/api/events` | `ADMIN` | Create a new event (enforces unique `eventCode`) |
| `PUT` | `/api/events/:id` | `ADMIN` | Update an existing event |
| `DELETE` | `/api/events/:id` | `ADMIN` | Delete an event |
| `POST` | `/api/events/:id/book` | Authenticated | Atomically book tickets for an upcoming event |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | Increment `seatsAvailable` for an event |
| `GET` | `/api/bookings/me` | Authenticated | List logged-in user's bookings with event details |
| `POST` | `/api/bookings/:id/cancel` | Authenticated (Owner) | Cancel a `CONFIRMED` booking before event start & restore seats |

---

## Test Report

### Backend Integration Tests (`npm run test:coverage`)

- **Test Suites:** `3 passed, 3 total` (`tests/auth.test.ts`, `tests/events.test.ts`, `tests/bookings.test.ts`)
- **Tests:** `40 passed, 40 total` (executed against real PostgreSQL `event_booking_test`)

| Metric | Coverage |
| :--- | :--- |
| **Statements** | `90.05%` |
| **Branches** | `63.63%` |
| **Functions** | `94.66%` |
| **Lines** | `90.05%` |

### Frontend Component & UI Tests (`npm test`)

- **Test Files:** `1 passed, 1 total` (`src/test/app.test.tsx`)
- **Tests:** `8 passed, 8 total` (Vitest + React Testing Library)
- **Production Build:** `tsc -b && vite build` passed with zero errors.

---

## Screenshots

### Events Dashboard
![Events Dashboard](docs/screenshots/dashboard.png)

### Search & Filter
![Search and Filter](docs/screenshots/search-filter.png)

### Booking Modal
![Booking Modal](docs/screenshots/booking-modal.png)

### My Bookings
![My Bookings](docs/screenshots/my-bookings.png)

### Admin Panel
![Admin Panel](docs/screenshots/admin-panel.png)

---

## My AI Usage

### Tool Used
- **Antigravity** (AI pair-programming assistant)

### How AI Was Used
- **TDD Workflow:** Collaborated in strict Red-Green-Refactor cycles—writing failing Supertest integration tests first, verifying RED failures against PostgreSQL, implementing minimal clean SOLID layers for GREEN, and extracting shared helpers during REFACTOR.
- **Backend Architecture & Concurrency:** Designed the `routes -> controllers -> services -> repositories` separation with constructor-injected repository interfaces and `prisma.$transaction` atomic `updateMany` operations for booking and cancellation safety.
- **Frontend Scaffolding & Testing:** Scaffolded the React + TypeScript + Tailwind CSS SPA (`AuthContext`, Axios JWT interceptor, Events Dashboard, Search/Filter bar, Booking Modal, My Bookings, Admin Panel) and Vitest + React Testing Library tests.

### Personal Reflection
Working in strict Red-Green-Refactor cycles with Antigravity kept every feature grounded in real PostgreSQL integration tests before writing implementation code. Reviewing each phase's diff and test output helped catch edge cases early—such as route ordering (`/search` before `/:id`), atomic `updateMany` guards for concurrent bookings/cancellations, TypeScript `dist/server.js` build paths for Render, and dark-mode contrast—while maintaining clean SOLID boundaries across the entire stack.
