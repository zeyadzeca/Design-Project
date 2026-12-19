# Authentication Diagnostic Report

## Root cause
**The backend API process was not running.** The login page itself, the
frontend code, the API contract, password hashing, and the database were all
correct. When `POST /api/auth/login` cannot reach `localhost:4000`, Axios
throws a network error and the UI showed a generic failure — which looked
like a credential problem.

Evidence: `curl http://localhost:4000/api/health` returned nothing while
`:5173` was still serving the SPA; after restarting `node backend/dist/server.js`,
health + login + the Vite `/api` proxy all returned valid JWTs.

Contributing UX issue (fixed): network failures surfaced as Axios's raw
"Network Error". `errorMessage()` now returns
"Cannot reach the server. Make sure the backend is running (npm run dev:backend)."

## Files inspected / responsible
- `backend/src/modules/auth/{routes,controllers,services,repositories}` — correct
- `backend/src/shared/utils/{password,jwt}.ts` — bcryptjs hash/compare, JWT sign/verify
- `backend/src/shared/middleware/auth.middleware.ts` — Bearer verification
- `backend/src/database/db.ts` — Singleton pool → `CampusReservationDB`
- `frontend/src/pages/auth.tsx`, `context/AuthContext.tsx`, `services/api.ts`
- `frontend/vite.config.ts` — `/api` → `http://localhost:4000` proxy (verified working)

## Database query used
`UserRepository` selects from `dbo.Users` by `Email` (case-insensitive via
DB collation), then `getAuthContext` joins `UserRoles→Roles→Permissions`.
Columns verified: `Email`, `PasswordHash`, `IsActive`, `FirstName`, `LastName`.

## Password hashing
- Register & seed: `bcryptjs.hash(pw, 10)` (`shared/utils/password.ts`).
- Login: `bcryptjs.compare(plain, storedHash)` — no double hashing, no
  plaintext compare, hash never logged.
- Seed admin `admin@campus.edu` uses same bcryptjs path → compatible.

## Frontend/backend integration
- `AuthContext.login()` POSTs `{email,password}` → stores `data.token` in
  `localStorage('crs_token')` → `api` interceptor adds `Authorization: Bearer`.
- `/auth/me` revalidates on refresh; 401 clears token. Logout removes it.
- Login page shows backend `error.message` via `ErrorBox`.

## Changes made
1. `frontend/src/services/api.ts` — friendly message when backend unreachable.
2. Restarted backend (`node backend/dist/server.js`).
3. Created role-test accounts `test.faculty@campus.edu`, `test.staff@campus.edu`
   and assigned FACULTY(2)/STAFF(3) via admin `PATCH /users/:id/roles`.

## Tests executed (all real, against SQL Server)
| Case | Result |
|---|---|
| admin@campus.edu / correct | 200 + JWT, roles=[ADMIN] |
| test.faculty@campus.edu | 200 + JWT, roles=[FACULTY] |
| test.staff@campus.edu | 200 + JWT, roles=[STAFF] |
| test.member@campus.edu (STUDENT) | 200 + JWT |
| admin + wrong password | 401 "Invalid email or password" |
| nonexistent email | 401 same message (no user enumeration) |
| empty email/password | 400 zod field errors |
| Login via `localhost:5173/api` proxy | 200 + JWT |
| `GET /api/health`, `/api/auth/me` with token | 200 |

## Remaining problems
- Backend must be running for login — if it stops, the UI now says so
  explicitly. For demo robustness run `npm run dev:backend` first.
- JWT is stateless (no server-side revocation); documented limitation.
- No automated auth test suite; scenarios above are manual API tests.
