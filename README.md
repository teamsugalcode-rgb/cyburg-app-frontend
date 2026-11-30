# Cyburg App Frontend

Next.js app for **CYBURG INDUSTRIAL EQUIPMENT TRADING**.

See the root [README](../README.md) for the full system overview, architecture docs, and deployment steps. This file covers frontend-only installation and local running.

## Prerequisites

- Node.js **20+**
- npm
- The [backend API](../cyburg-app-backend/README.md) running (locally or deployed)

## Installation

```powershell
cd "D:\PROGRAMMING\CYBURG APP\cyburg-app-frontend"
npm install
```

## Configuration

```powershell
Copy-Item .env.example .env.local   # skip if .env.local already exists
```

Edit `.env.local`:

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Base URL of the backend API, e.g. `http://localhost:4000/api` |

## Running

```powershell
npm run dev       # development — http://localhost:3000
npm run build     # production build
npm run start     # run the production build
npm run lint      # lint
```

Make sure the backend is running first (see [backend README](../cyburg-app-backend/README.md)) and that `NEXT_PUBLIC_API_URL` points to it.

## Default login

Uses the admin account created by the backend's seed script:

| Field    | Value               |
|----------|---------------------|
| Email    | admin@cyburg.local  |
| Password | Admin@12345         |

**Change this password before production.**
