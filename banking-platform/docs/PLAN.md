# DELIVERY PLAN

## 1. Approach (CONFIRMED REQUIREMENT)
Phased delivery, planning-first. No development before explicit approval.

## 2. Phases

### Phase 0 — Project documentation and architecture approval (CURRENT)
- Deliverables: this docs package, risk register, open decisions.
- Exit gate: stakeholder review, decisions resolved/accepted, architecture sign-off.

### Phase 1 — Multi-tenant foundation
- Tenant model, platform admin, tenant config, auth skeleton, Postgres/Flyway baseline, Redis, observability, CI.
- Includes tenant isolation tests and RLS baseline.

### Phase 2 — Authentication and employee management
- OIDC integration, MFA, sessions, employee master, branch assignment, login history.

### Phase 3 — RBAC and approval engine
- Permission catalog, role templates, ABAC, workflow engine, inbox/actions, audit.

### Phase 4 — Customer and KYC management
- Customer master, search, documents/photos/signatures, KYC workflow, screening hooks.

### Phase 5 — Account management and financial ledger
- Product config basics, account numbering engine, account lifecycle, GL/journal/balances/holds.

### Phase 6 — Transactions and branch operations
- Cash/teller/vault, internal transfers, day open/close, statements, reconciliation basics.

### Phase 7 — Deposits and banking products
- Savings/current/FD/RD/sweep-in rules, interest accrual/posting, maturity.

### Phase 8 — Loans, cards, cheques and demand drafts
- Loan origination/servicing, card workflows/integration hooks, cheque/DD services.

### Phase 9 — Customer digital banking
- Customer portal end-to-end flows, beneficiaries, statements, device management, support.

### Phase 10 — UPI, FASTag and external integrations
- Authorized rail integrations, webhooks, reconciliation, dispute hooks.

### Phase 11 — Compliance, audit and reporting
- Regulatory reports, AML/fraud case workflows, audit exports, retention.

### Phase 12 — Security testing, performance testing and production readiness
- Pen test, load test, DR drill, runbooks, go-live checklist.

## 3. Cross-phase tracks
- Security & privacy: every phase.
- Testing/automation: every phase.
- Documentation updates: every phase.
- Compliance validation: phases 0,2,4,6,8,10,11,12.

## 4. Dependencies (high level)
- Phase 1 depends on O-002/O-003/O-008/O-012 decisions.
- Phase 4 depends on KYC partner/legal decisions (O-004).
- Phase 8 cards/payments depend on processor/PCI scope (O-006).
- Phase 10 depends on rail partner contracts (O-005/O-007).
- Phase 11 depends on regulator/bank report catalog (O-011).

## 5. Definition of Ready (DoR) for development
- Phase spec approved.
- Open decisions for phase resolved or mitigated.
- Data model/API/security requirements reviewed.
- Test strategy and acceptance criteria defined.

## 6. Definition of Done (DoD)
- Code + migrations + tests + docs + security checks complete.
- Tenant isolation and audit verified.
- No critical/high open vulnerabilities.
- Runbook/observability added.
- Stakeholder acceptance for phase scope.

## 7. Suggested team roles
- Product/BA, banking domain SME, architect, backend, frontend, DBA, QA, security, DevOps/SRE, compliance/legal liaison. 

## 8. Indicative Sequence & Gates (PROPOSED DESIGN)
*Note: No dates committed. Sequence assumes a dedicated team.*

| Phase | Gate / Key Deliverable |
|---|---|
| **0. Documentation** | **Approval of Spec** (You are here). |
| **1. Foundation** | Tenant isolation verified, DB/Redis up, CI/CD pipeline green. |
| **2. Auth & Emp** | Employee login w/ MFA, RBAC skeleton, Audit logs working. |
| **3. RBAC & Workflow** | Approval engine functional, Maker-Checker proven. |
| **4. Customer & KYC** | Customer onboarding flow complete, Document storage secure. |
| **5. Accounts & Ledger** | **Core Banking MVP**: Account open, Deposit, Withdrawal, Balanced Ledger. |
| **6. Branch Ops** | Day-end/Day-begin, Teller balancing, Cash management. |
| **7. Products** | FD/RD interest engine, Product configuration active. |
| **8. Loans & Cards** | Loan origination workflow, Card integration hooks. |
| **9. Digital Banking** | Customer Portal live (View/Transfer), Mobile responsive. |
| **10. Integrations** | UPI/IMPS/NEFT live (or mocked/sandboxed), Reconciliation. |
| **11. Compliance** | Regulatory reports, Audit exports, Fraud rules. |
| **12. Go-Live** | Pen-test passed, DR drill passed, Production sign-off. |

## 9. Resource Plan (Indicative)

| Role | Count | Focus |
|---|---|---|
| **Product Owner / BA** | 1 | Requirements, Backlog, Acceptance |
| **Solution Architect** | 1 | Design, Security, Standards |
| **Backend Lead** | 1 | Core, Ledger, API |
| **Backend Devs** | 2-3 | Modules, Integrations |
| **Frontend Lead** | 1 | Design System, Architecture |
| **Frontend Devs** | 2 | Portals (HO, Branch, Customer) |
| **DBA / Data Eng** | 1 | Schema, Migration, Performance |
| **QA / SDET** | 2 | Automation, Security, Performance |
| **DevOps / SRE** | 1 | Infra, CI/CD, Monitoring |
| **Compliance/Security** | 0.5 | Review, Audit, Policy |

*Total: ~10-12 FTEs for full-scale execution.*

## 10. Work Breakdown Structure (WBS) - High Level

### 1. Foundation
- 1.1 Repo setup & CI/CD
- 1.2 Multi-tenant DB schema & RLS
- 1.3 Platform Admin Portal (Tenant provisioning)

### 2. Core Banking
- 2.1 Auth (OIDC/MFA)
- 2.2 Employee & RBAC
- 2.3 Customer & KYC
- 2.4 Ledger & Account Engine
- 2.5 Transaction Processing

### 3. Channels & Products
- 3.1 Branch Portal (Teller/Ops)
- 3.2 Head Office Portal (Config/Reports)
- 3.3 Customer Portal (Web/Mobile)
- 3.4 Loan & Deposit Products

### 4. Integrations & Compliance
- 4.1 Payment Switch (UPI/IMPS)
- 4.2 Notifications (SMS/Email)
- 4.3 Regulatory Reporting
- 4.4 Audit & Security Hardening
