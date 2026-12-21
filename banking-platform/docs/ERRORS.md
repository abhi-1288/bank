# ERRORS / GAPS / VALIDATION CHECKLIST

## 1. Purpose
Track known gaps, inconsistencies to avoid, and current validation checks.

## 2. Known gaps to resolve before later phases (OPEN DECISION)
- O-001 Tenant model for bank groups/subsidiaries.
- O-002 RLS shared schema vs schema-per-tenant vs DB-per-tenant default.
- O-003 Auth provider choice (Auth.js/custom OIDC service vs managed IdP).
- O-004 KYC/CKYC/PAN/Aadhaar permitted flows and data handling.
- O-005 Payment rail partners and settlement model.
- O-006 Card processor and PCI scope.
- O-007 FASTag partner model.
- O-008 Object storage/KMS provider.
- O-009 SMS/email/push providers (DLT).
- O-010 Sanctions/PEP screening provider.
- O-011 Regulatory report catalog/formats.
- O-012 RPO/RTO targets and DR region/residency.
- O-013 Native mobile app vs responsive web only.
- O-014 Maker-checker default matrix.
- O-015 Session absolute timeout values.
- O-016 Redis HA mode.
- O-017 Observability stack.
- O-018 Availability target/SLA.

## 3. Common errors to avoid (must not happen)

| Error | Prevention |
|---|---|
| Using float/double for money | Use `NUMERIC` in DB, integer paise/`BigInt` guards in the bank engine, decimal strings in APIs |
| Editing/deleting posted ledger rows | DB triggers/policies + reversal-only workflow |
| Missing tenant_id filter | Tenant context middleware + RLS + repository conventions + tests |
| Inferring product from account number | Store `product_type` explicitly; numbering is identifier only |
| Storing PAN/CVV/PIN/secrets in logs/DB | Tokenization, masking, secret manager, log filters |
| Self-approval of restricted action | Workflow engine enforces maker != checker |
| Duplicate payment on retry | Idempotency key + unique constraint + request hash |
| Direct balance update bypassing journal | All money movement posts balanced journals |
| Treating FingerprintJS as MFA | Use only as risk signal; MFA separate |
| Claiming regulatory compliance | Mark as workstream; require bank/legal validation |
| Using Firestore as financial ledger | PostgreSQL is system of record |

## 4. Consistency validation checklist
- [x] All required docs created.
- [x] Phase 1 source, migrations, and sandbox built in the repo (production deployment pending).
- [x] Money = NUMERIC / integer paise / decimal string documented consistently.
- [x] Account numbers = VARCHAR, configurable, versioned, concurrency-safe.
- [x] Ledger immutable; reversals only; idempotency required.
- [x] Tenant isolation + RLS described.
- [x] RBAC + ABAC + maker-checker + no self-approval documented.
- [x] External dependencies and open decisions labeled.
- [x] AI advisory-only guardrails documented.
- [ ] Stakeholder review completed (pending).
- [ ] Open decisions resolved/accepted (pending).

## 5. Review notes
- The repository root contains the implemented Next.js app; this docs folder describes and tracks it.
- BANK APP docs live under `banking-platform/`; implementation lives in `app/`, `lib/`, `db/`, and `tests/`. 

## 6. Review Sign-Off Checklist (PROPOSED DESIGN)

**Reviewers**: Product Owner, Architecture, Security, Compliance, Operations.

| Area | Check | Status |
|---|---|---|
| **Scope** | All 5 portals and core modules covered? | [ ] |
| **Architecture** | Modular monolith, tenant isolation, stack confirmed? | [ ] |
| **Database** | Schema covers ledger, tenancy, RLS, numbering? | [ ] |
| **Security** | Auth, RBAC, audit, encryption, no-Firestore-ledger rules clear? | [ ] |
| **Compliance** | KYC/AML/DPDP/CERT-In workstream and evidence identified? | [ ] |
| **Operations** | Backup/restore, DR, runbooks, monitoring defined? | [ ] |
| **Risks** | Major risks have mitigations/owners? | [ ] |
| **Decisions** | Open decisions assigned owners/dates? | [ ] |
| **Plan** | Phases, gates, and DoR/DoD acceptable? | [ ] |

**Sign-off**:
- Name: ____________________  Role: ____________  Date: ____  Decision: Approve / Changes Needed
- Name: ____________________  Role: ____________  Date: ____  Decision: Approve / Changes Needed
- Name: ____________________  Role: ____________  Date: ____  Decision: Approve / Changes Needed
