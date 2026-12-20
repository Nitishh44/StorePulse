# StorePulse

A role-based full-stack store rating platform built with React, Express 5, and MySQL (TiDB Cloud compatible). Administrators manage users and stores, normal users discover and rate stores on a 1–5 scale, and store owners track ratings and recent reviewers.

- **Repository:** https://github.com/Nitishh44/StorePulse
- **Live Demo:** https://roxiler-fsdi-frontend.vercel.app *(update this URL if you renamed the Vercel project)*

## Tech Stack

- **Frontend:** React 19, Vite, Axios
- **Backend:** Node.js, Express 5, `jsonwebtoken` (JWT), `bcryptjs`, `express-rate-limit`, `cors`
- **Database:** MySQL 8 / TiDB Cloud (`mysql2/promise` with optional TLS 1.2 via `DB_SSL=true`)
- **Testing & Linting:** Node.js Test Runner (`node --test`), ESLint

## Key Features

- **Role-Based Access Control (RBAC):** JWT-authenticated endpoints protected by role middleware for `ADMIN`, `USER`, and `STORE_OWNER`.
- **Server-Side Search, Sorting, Filtering & Pagination:**
  - Admin user and store tables support debounced search, role filtering (users), allowlisted column sorting (`Object.hasOwn`), and paginated API responses (`limit` capped at 100).
  - User store exploration supports search by name or address, server-side sorting (`name`, `averageRating`, `totalRatings`, `id`), and pagination.
- **Auth Rate Limiting:** Dedicated `express-rate-limit` limiters (15-minute window, Draft-8 standard headers) on `/api/auth/signup` (10 req), `/api/auth/login` (15 req), and `/api/auth/change-password` (10 req). *Note: Default in-memory storage is per-instance on serverless deployments; use an external store such as Redis for distributed rate limiting.*
- **Relational Data Integrity:** InnoDB schema (`backend/database/schema.sql`) with foreign keys (`ON DELETE RESTRICT` for store owners, `ON DELETE CASCADE` for ratings), `CHECK` constraints (name length 20–60, address length up to 400, rating 1–5), composite indexes, and `UNIQUE (user_id, store_id)` enforcing one rating per user per store.
- **Atomic Rating Upserts & Aggregations:** Ratings use `INSERT ... ON DUPLICATE KEY UPDATE`, and average ratings/counts are computed with SQL `JOIN` + `GROUP BY` queries.
- **Hardened Configuration:** `FRONTEND_URL` CORS allowlist, startup validation for `JWT_SECRET`, `trust proxy` set to `1`, parameterized SQL queries, `ER_DUP_ENTRY` mapped to `409 Conflict`, and centralized error handling.

## API Overview

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | API status check |
| `POST` | `/api/auth/signup` | Public (rate-limited) | Register a `USER` account |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticate and issue JWT |
| `PUT` | `/api/auth/change-password` | Authenticated (rate-limited) | Update current user's password |
| `GET` | `/api/users` | `ADMIN` | List users (`search`, `role`, `sortBy`, `sortOrder`, `page`, `limit`) |
| `GET` | `/api/users/dashboard/stats` | `ADMIN` | Aggregate platform counts |
| `GET` | `/api/users/:id` | `ADMIN` | Fetch user details and owned store ratings |
| `POST` | `/api/users` | `ADMIN` | Create user with assigned role |
| `POST` | `/api/stores` | `ADMIN` | Create a store linked to a `STORE_OWNER` |
| `GET` | `/api/stores` | `ADMIN` | List stores (`search`, `sortBy`, `sortOrder`, `page`, `limit`) |
| `GET` | `/api/stores/user` | `USER` | Explore stores with `myRating` (`search`, `sortBy`, `sortOrder`, `page`, `limit`) |
| `GET` | `/api/stores/owner/dashboard` | `STORE_OWNER` | View owned store metrics and recent raters |
| `POST` | `/api/ratings` | `USER` | Create or update a 1–5 store rating |

## Environment Variables

**Backend (`backend/.env`):**

```env
PORT=5000
DB_HOST=your-db-host
DB_PORT=4000
DB_USER=your-db-user
DB_PASSWORD=your-db-password
DB_NAME=roxiler_db
DB_SSL=true
JWT_SECRET=your-long-random-secret
FRONTEND_URL=http://localhost:5173