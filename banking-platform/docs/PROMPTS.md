# PROMPTS

## 1. Purpose
Guide safe use of AI agents for continued implementation of the existing BANK APP app.

## 2. Standing rules
- Phase 1 is implemented; later phases still require explicit approval.
- Generate code/migrations only for approved tasks in `TASKS.md`.
- Apply migrations via `npm run migrate`; never hand-edit production data.
- Use synthetic data only; no real customer data or live rail credentials.
- Follow `AGENTS.md` and update docs in the same change.

## 3. Required context in implementation prompts
- Current phase/task from `TASKS.md`.
- Relevant docs (`REQUIREMENTS.md`, `API.md`, `DATABASE.md`, `SECURITY.md`).
- Tenant/RBAC/audit expectations.
- Money rule: PostgreSQL `NUMERIC`, integer paise with `BigInt` guards in the engine, validated decimal strings in APIs; never floats.
- Acceptance tests (happy + negative).
- Windows commands for verification.

## 4. Safe prompt template
```text
Phase/task: [approved item from TASKS.md]
Repo: existing H:\abhijeet\bank Next.js app; do not create a duplicate project.
Read: [list of docs] before writing code.
Scope: [files/modules to add or change].
Constraints: Node.js + TypeScript; PostgreSQL with tenant_id/RLS; deny-by-default RBAC; synthetic data only.
Money: NUMERIC in DB, integer paise/BigInt guards in engine, decimal strings in APIs; no floats.
Deliverables: code, db/migrations/V*.sql if needed, tests, docs update.
Verify: npm run typecheck; npm run lint; npm run test; npm run build.
Report: files changed, commands run, test counts, remaining config steps.
Stop before: next phase, production deployment, live integrations.
```

## 5. Example local setup prompt (replaces old docker-compose example)
```text
Verify the local database setup for the existing Node.js app.
Deliverables: confirm .env.example and docs describe npm run db:setup and npm run migrate; no docker-compose.yml is required.
Acceptance: on a running local PostgreSQL, npm run db:setup configures .env.local and npm run migrate applies all db/migrations/V*.sql.
```
