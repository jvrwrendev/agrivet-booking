# AGRIVET Booking System

AGRIVET is a full-stack booking and operations platform for agricultural supply workflows. It includes a Node.js/Express API, a React web admin/client portal, and an Expo React Native mobile app for Agent and Branch roles.

## Repository Structure

```text
.
├── api/                    # Express + TypeScript + Prisma API (PostgreSQL)
├── frontend/
│   ├── client-web/         # React + Vite + TypeScript web app
│   └── client-app/         # Expo + React Native + TypeScript mobile app
└── logo/                   # Branding assets
```

## Tech Stack

- **API:** Node.js, Express, TypeScript, Prisma, PostgreSQL, JWT cookie/Bearer auth
- **Web:** React, Vite, TypeScript, Tailwind CSS, shadcn/ui-style components
- **Mobile:** Expo, React Native, TypeScript, NativeWind, React Navigation
- **Real-time/location:** Socket.IO and GPS/location tracking for supported flows

## Key Capabilities

- Role-based access control (RBAC) for Admin/Super Admin, Agent, and Branch users
- Authentication with email verification and protected-session handling
- Agent and Branch registration approval workflow (Pending/Approved/Declined/Suspended)
- Booking/order management for Agent and Branch workflows
- Inventory/catalog management with real backend data
- Live tracking/map integration for agent/booking visibility
- Settings, branding, profile management, and audit-aware admin workflows

## Prerequisites

- **Node.js** 20+ recommended
- **npm** 10+ recommended
- **PostgreSQL** 14+ (or compatible)
- **Expo Go** / Android emulator / iOS simulator for mobile development (as needed)

## Environment Setup

### 1) API environment

Create `api/.env` from the example:

```bash
cp api/.env.example api/.env
```

Important variables in `api/.env.example`:

- `PORT` - API port (default `4000`)
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - long random secret for auth tokens
- `CORS_ORIGIN` - allowed frontend origins (web/mobile/dev)
- `NODEMAIL_*` - Gmail SMTP/App Password settings for email verification
- `SEED_ADMIN_*` - bootstrap Super Admin credentials

### 2) Web environment

Check/create web env file as needed:

```bash
cp frontend/client-web/.env.example frontend/client-web/.env.local
```

Review `frontend/client-web/.env.example` for required API/base URL variables.

### 3) Mobile environment

Check/create mobile env file as needed:

```bash
cp frontend/client-app/.env.example frontend/client-app/.env
```

Review `frontend/client-app/.env.example` for required API/base URL variables.

## Installation

Install dependencies per package:

```bash
# API
cd api
npm install

# Web
cd ../frontend/client-web
npm install

# Mobile
cd ../client-app
npm install
```

## Database Setup (API)

From `api/`:

```bash
# Generate Prisma client (if needed)
npx prisma generate

# Run migrations (development)
npm run db:migrate

# Seed initial data/admin
npm run db:seed
```

Useful commands:

```bash
npm run db:studio           # Open Prisma Studio
npm run db:migrate:deploy   # Apply migrations in deployment environments
```

## Running the Apps

Use separate terminals.

### API

```bash
cd api
npm run dev
```

Default: `http://localhost:4000` (based on `PORT`).

### Web (client-web)

```bash
cd frontend/client-web
npm run dev -- --host 0.0.0.0
```

Vite will print the local/dev URL (commonly `http://localhost:5173`).

### Mobile (client-app)

```bash
cd frontend/client-app
npm start -- --clear
```

Then run on a device/emulator:

```bash
npm run android
npm run ios
npm run web
```

## Default Seeded Accounts

If you use the API seed with default `api/.env.example` values:

| Role | Email | Password |
| --- | --- | --- |
| SUPER_ADMIN | `admin@agrivet.local` | `StrongPass!2026` |

> Actual seeded credentials depend on `SEED_ADMIN_*` values in `api/.env`.  
> Agent/Branch accounts created through registration may require email verification and **System Admin approval** before access, depending on the configured workflow.

## Verification / Quality Checks

### API

```bash
cd api
npm run typecheck
npm run build
```

### Web

```bash
cd frontend/client-web
npm run typecheck
npm run lint
npm run build
```

### Mobile

```bash
cd frontend/client-app
npm run typecheck
npm run lint
npm run test
```

## Development Notes

- **Auth/RBAC:** Protected endpoints and UI actions are permission-aware. Do not bypass guards or RBAC checks.
- **Data:** The system is designed to use real backend/database data (no mock production data).
- **Approval workflow:** Agent/Branch registrations can be `PENDING` until approved by a System Admin. Declined/suspended accounts are restricted from protected access.
- **CORS:** Ensure `CORS_ORIGIN` in `api/.env` includes the web/mobile origins you use locally.
- **Prisma:** After schema changes, run migrations and regenerate Prisma client as needed.

## Troubleshooting

- **CORS errors in browser/mobile:** Verify `CORS_ORIGIN` includes the exact frontend origin.
- **Email verification not sending:** Confirm `NODEMAIL_USER` and `NODEMAIL_PASS` (Gmail App Password) are valid.
- **Login blocked after registration:** Check email verification and account approval status (Agent/Branch may be pending admin approval).
- **Prisma/client issues:** Run `npx prisma generate` in `api/`, and ensure `DATABASE_URL` is correct.
- **Mobile cannot reach API:** Use the correct reachable API host/IP for your device/emulator and update mobile env.

## Additional Documentation

- Mobile app details: [`frontend/client-app/README.md`](frontend/client-app/README.md)

## License

Internal/private project unless otherwise specified.