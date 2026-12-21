# AGENTS.md (Project Working Rules)

## Purpose
Rules for AI/human contributors working in this repository.

## Current phase (CONFIRMED REQUIREMENT)
- Phase 1 foundation and the 5-portal sandbox are implemented in the existing Next.js app.
- Continue only approved work from `docs/TASKS.md`; later phases require explicit approval.
- Schema changes go through `db/migrations/V*.sql` and `npm run migrate`.
- Production deployment remains gated; no live banking integrations or real customer data.

## Working rules
- Read relevant docs before proposing changes; keep cross-doc consistency.
- Never invent regulatory permissions, IFSC codes, account-number standards, or partner integrations.
- Label uncertain items as CONFIRMED REQUIREMENT / PROPOSED DESIGN / ASSUMPTION / OPEN DECISION / EXTERNAL DEPENDENCY.
- Preserve financial integrity: PostgreSQL `NUMERIC`, `VARCHAR` account numbers, integer-paise/`BigInt` guards in the bank engine, immutable posted ledger, reversals only, idempotency.
- Preserve tenant isolation in every query and design.
- Prefer clear file paths and minimal, reviewable changes.
- Do not overwrite unrelated user work.
- Update docs in the same change when code or schema changes.

## Required checks before concluding a task
- Code/schema/migration changes are reflected in `app/`, `lib/`, `db/migrations/`, and docs.
- `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` pass for code changes.
- `DECISIONS.md` and `RISK_REGISTER.md` are accurate when decisions or risks change.
- Terminology is consistent (tenant/bank/customer/account/ledger).

## Master governance rules (CONFIRMED REQUIREMENT)
1. **No hallucinations**: never invent banking rules, IFSC codes, or regulatory standards; mark unknown items `OPEN DECISION`.
2. **Consistency is king**: if a term changes, update it in all docs.
3. **Definition of done**: schema (with RLS), API contract (with validation), UI flow, RBAC/audit review, and happy/negative tests.
4. **Financial integrity**: no delete/update on posted money records; insert journals only; `SUM(debits) = SUM(credits)`.
5. **Tenant isolation**: every tenant query includes `tenant_id`; RLS is the backstop.
6. **Label everything**: use status tags relentlessly.
7. **Read first**: read `docs/` before writing code.
8. **Update docs**: docs move with code in the same change.
9. **Security first**: deny by default; explicitly grant permissions.
10. **Fail safe**: if an integration fails, fail closed (no money credit).

**Violation of these rules is a blocking defect.**

## How to work (per feature)
Before marking a feature ready:
- [ ] Requirement is clear in `REQUIREMENTS.md`.
- [ ] Data fields and RLS are defined in `DATABASE.md`/migrations.
- [ ] Endpoint and error contract are defined in `API.md`.
- [ ] Caller permissions and audit events are defined.
- [ ] UI flow, empty state, and error state are defined.
- [ ] Edge cases (network failure, double click, retry) are defined.
- [ ] `db/migrations/V*.sql` is updated and runnable via `npm run migrate`.
- [ ] Happy and negative tests exist.

## Approval request template (PROPOSED DESIGN)
**Subject**: Approval Request: [Phase/Feature Name]

1. **Summary**: what is delivered and links to docs/PR.
2. **Checklist**: requirements, tests, security review, docs.
3. **Risks/decisions**: new risks and open decisions.
4. **Evidence**: logs, test output, or demo.
5. **Ask**: "I request approval to merge/deploy/proceed to the next phase."
