# API Routes

Base: `/api` — all responses `{ success, data, meta? }` or `{ success:false, error:{code,message,details?} }`.
Interactive docs: Swagger UI at `/api/docs` (source: `backend/src/config/openapi.ts`).

## Auth
- `POST /auth/register` `POST /auth/login` `GET /auth/me` `PATCH /auth/me`
- `POST /auth/forgot-password` (placeholder — no email infra)

## Users (admin)
- `GET /users` `GET /users/:id` `PATCH /users/:id` `PATCH /users/:id/status` `PATCH /users/:id/roles`

## Trainings
- `GET|POST /trainings` `PUT /trainings/:id` `POST /users/:id/trainings`

## Eligibility
- `POST /eligibility/check` `GET /eligibility/users/:id` `GET /eligibility/resources/:id/rules`
- `POST /eligibility/rules` `PUT /eligibility/rules/:id`

## Resources
- `GET /resources` `GET /resources/tree` `GET /resources/:id`
- `POST /resources` `PUT /resources/:id` `PATCH /resources/:id/status`
- `GET|POST /resources/:id/features` `DELETE /resources/:id/features/:featureId`
- `GET|PUT /resources/:id/operating-hours`
- `GET|POST /resources/:id/maintenance` `PUT /resources/maintenance/:id` `PATCH /resources/maintenance/:id/cancel`

## Reservations
- `GET /reservations/availability` `POST /reservations`
- `GET /reservations/my` `GET /reservations` (admin) `GET /reservations/:id/history`
- `PATCH /reservations/:id` `DELETE /reservations/:id` `POST /reservations/:id/no-show`

## Check-in
- `POST /checkins` (reservationId or qrToken)

## Approvals
- `GET /approvals/pending` `GET /approvals/:id` `PATCH /approvals/:id/decision`

## Waitlist
- `POST /waitlists/join` `GET /waitlists/my` `GET /waitlists/:id`
- `POST /waitlists/entries/:entryId/respond` `DELETE /waitlists/entries/:entryId`

## Calendar & reports
- `GET /calendar/events` `GET /calendar/export` `POST /calendar/import` (mock provider)
- `GET /reports/utilization`

## Notifications
- `GET /notifications` `PATCH /notifications/:id/read`
