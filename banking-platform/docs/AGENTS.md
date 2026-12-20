# AGENTS.md (Project Working Rules)

## Purpose
Rules for AI/human contributors working in this repository.

## Current phase (CONFIRMED REQUIREMENT)
- Planning and documentation only.
- Do not start coding.
- Do not create DB tables/migrations.
- Do not deploy.

## Working rules
- Read relevant docs before proposing changes; keep cross-doc consistency.
- Never invent regulatory permissions, IFSC codes, account-number standards, or partner integrations.
- Label uncertain items as CONFIRMED REQUIREMENT / PROPOSED DESIGN / ASSUMPTION / OPEN DECISION / EXTERNAL DEPENDENCY.
- Preserve financial-integrity constraints: NUMERIC money, VARCHAR account numbers, immutable posted ledger, reversals only, idempotency.
- Preserve tenant isolation in every design.
- Prefer clear file paths and minimal, reviewable changes.
- Do not overwrite unrelated user work.

## Required checks before concluding planning work
- Docs exist and are non-empty.
- DECISIONS and RISK_REGISTER updated.
- No code/schema/migration artifacts created.
- Terminology consistent (tenant/bank/customer/account/ledger). 

## 11. Master Governance & Completion Rules (CONFIRMED REQUIREMENT)

1.  **No Hallucinations**: Never invent banking rules, IFSC codes, or regulatory standards. If unknown, mark as `OPEN DECISION`.
2.  **Consistency is King**: If you change a term in one doc (e.g., "Customer ID"), grep and update it in ALL docs.
3.  **The "Done" Definition**: A feature is not "Done" until it has:
    -   Database Schema (with RLS)
    -   API Contract (with validation)
    -   UI Wireframe/Flow
    -   Security Review (RBAC + Audit)
    -   Test Case (Happy + Negative)
4.  **Financial Integrity**: No "delete" or "update" on money tables. Only "insert" (Journals). `Sum(Dr) == Sum(Cr)` always.
5.  **Tenant Isolation**: Every single query must include `tenant_id`. No exceptions.
6.  **Label Everything**: Use `CONFIRMED`, `PROPOSED`, `ASSUMPTION` tags relentlessly.
7.  **Read First**: Before writing code, read the `docs/` folder.
8.  **Update Docs**: If code changes logic, update the docs *in the same PR*.
9.  **Security First**: "Deny by default". Explicitly grant permissions.
10. **Fail Safe**: If an integration fails, fail closed (don't credit money).

**Violation of these rules is a blocking defect.**
 

## 12. "How to Work" Checklist (Per Feature)

Before marking a feature as "Ready for Dev":
- [ ] **Requirement**: Is it in `REQUIREMENTS.md`? Is it clear?
- [ ] **Data**: Are DB fields defined in `DATABASE.md`? Is `tenant_id` present?
- [ ] **API**: Is the endpoint defined in `API.md`? Are errors handled?
- [ ] **Security**: Who can call this? (RBAC). Is it audited?
- [ ] **UI**: Is there a wireframe/flow? Are error states defined?
- [ ] **Edge Cases**: What if network fails? What if double-clicked?
- [ ] **Migration**: Is there a Flyway script plan?
- [ ] **Test**: Is there a happy path and negative test case?

**If any box is unchecked, the feature is NOT ready.**
 

## 13. Approval Request Template (PROPOSED DESIGN)

When asking for approval (Phase Sign-off or Feature Review), use this format:

**Subject**: Approval Request: [Phase/Feature Name]

**1. Summary**:
- What is being delivered?
- Link to Docs/PR.

**2. Checklist**:
- [ ] Requirements met (`REQUIREMENTS.md`)
- [ ] Tests passed (Unit/Integration)
- [ ] Security review done
- [ ] Docs updated

**3. Risks/Decisions**:
- Any new risks?
- Any open decisions blocking this?

**4. Demo/Evidence**:
- Screenshot/Video/Log snippet.

**5. Ask**:
- "I request approval to merge/deploy/proceed to next phase."
