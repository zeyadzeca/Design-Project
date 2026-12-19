# Testing Report

## Executed (sandbox, Linux, no SQL Server)
- \`cd backend && npm test\` → **16 tests, 16 passed, 0 failed**: all 15 patterns + approval-DTO rejection-reason rule. The native SQL driver is stubbed (\`tests/setup.cjs\`); pattern tests that touch services monkey-patch them, so these are behavior tests of the pattern logic, not database tests.
- \`tsc --noEmit\` (backend) and \`tsc -b && vite build\` (frontend): pass.

## NOT executed
The database is SQL Server Express with Windows Integrated Auth (\`msnodesqlv8\`, ODBC Driver 17), which cannot run in the sandbox. Therefore **not run**: registration/login against DB, RBAC over HTTP, resource CRUD, concurrency (the repository uses \`UPDLOCK, HOLDLOCK\` in a transaction, reviewed but untested), waitlist/offer expiry, check-in/no-show, calendar & reports SQL, frontend component tests (none exist), and the Student → Staff → Faculty → Admin → Student end-to-end scenario. **The E2E scenario has not passed or been attempted.**

## Fixed in this pass
- Pattern files renamed to the \`Name(PatternDesignPattern).ts\` convention; all imports updated.
- Added missing Command, Mediator, Memento, Reservation Facade; Singleton for JWT; all wired into controllers/services.
- Rejection now requires a reason (API-level validation).
- Added \`npm test\`.

## Remaining limitations
- E2E, DB-integration, concurrency and frontend tests still to be run on your machine (\`npm run db:seed\`, start both apps).
- Existing docs (\`DEMO_SCENARIOS.md\`, \`DESIGN_PATTERNS_AND_CODE_EXPLANATION.md\`, etc.) predate the renames and may reference old paths; \`PROJECT_ARCHITECTURE.md\`, \`DEMO_SCENARIO.md\` were not rewritten and demo credentials were not re-verified.
- No frontend UI for undo-update; Memento store is in-memory.
