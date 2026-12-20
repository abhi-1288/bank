# PROMPTS / AGENT USAGE

## 1. Purpose
Guide safe use of AI agents when implementation is later approved.

## 2. Rules (CONFIRMED REQUIREMENT)
- Planning-only until explicit approval to begin development.
- Never generate or deploy code/migrations without approval.
- Never invent regulatory facts, IFSCs, partner APIs, or compliance claims.
- Label uncertain items clearly.

## 3. Prompting best practices
- Provide the relevant doc path(s) and ask for doc-consistent output.
- Request small, reviewable changes.
- Require acceptance criteria and tests for code tasks.
- Ask for security/tenant/ledger impact in every change.

## 4. Required context to include in future implementation prompts
- Target phase and task ID from `TASKS.md`.
- Relevant docs: `REQUIREMENTS.md`, `ARCHITECTURE.md`, `DATABASE.md`, `LEDGER.md`, `SECURITY.md`, `RBAC.md`, `API.md`.
- Constraints: tenant isolation, NUMERIC money, VARCHAR account numbers, immutable ledger, idempotency.

## 5. Forbidden prompt outcomes
- Code that bypasses tenant checks or RBAC.
- Direct balance edits or posted-ledger mutation/deletion.
- Secrets in code/logs.
- Unreviewed external integration assumptions presented as fact.

## 6. Review checklist for AI-generated work
- Correctness and financial safety.
- Tenant isolation.
- Authz and audit.
- Tests added.
- Docs updated.
- No hidden assumptions. 

## 7. Safe Task Prompt Template (Copy/Paste)

```text
Task: [Phase X.Y] - [Short Name]
Context: Read banking-platform/docs/[RELEVANT_DOCS].md
Goal: [What to implement]

Constraints (MUST FOLLOW):
- Planning/Code: [State if code is allowed; currently planning only]
- Tenant isolation: every query scoped by tenant_id; RLS considered.
- Money: NUMERIC/BigDecimal/decimal strings only.
- Ledger: immutable posted entries; reversals only; idempotent commands.
- Security: RBAC/ABAC, audit logs, no secrets/PII in logs.
- No invented integrations/regulatory claims.

Deliverable:
- [Files to create/change]
- [Tests required]
- [Docs to update]

Acceptance Criteria:
- [ ] ...
- [ ] ...
```

## 8. Red-Flag Prompts (Do NOT use)

- "Just make it work quickly, skip tests."
- "Store money as float/double."
- "Update the ledger row to fix the balance."
- "Disable tenant checks for admin convenience."
- "Add this API without auth; we'll secure later."
- "Assume this bank rule/compliance requirement."
- "Commit secrets for now."
 

## 9. Example "Good" Prompt (Phase 1)

```text
Task: Phase 1.2 - Local DB Setup
Context: Read banking-platform/docs/DATABASE.md, DATABASE_PROVIDERS.md, DATABASE_MIGRATIONS.md.
Goal: Create a docker-compose.yml for local Postgres 16 and Redis.

Constraints:
- Postgres 16+ image.
- Env vars for user/pass/db (bankapp_dev).
- Volume persistence.
- Redis 7+ image.
- No production secrets committed.

Deliverable:
- docker-compose.yml
- .env.example
- README update with "how to run"

Acceptance Criteria:
- `docker-compose up` starts both services.
- Can connect to Postgres on localhost:5432.
- Can connect to Redis on localhost:6379.
```
