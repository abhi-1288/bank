# DECISIONS

Labels: `CONFIRMED REQUIREMENT`, `PROPOSED DESIGN`, `ASSUMPTION`, `OPEN DECISION`, `EXTERNAL DEPENDENCY`, `SUPERSEDED`.

## 1. Confirmed decisions
| ID | Decision | Rationale | Status |
|---|---|---|---|
| C-001 | Multi-bank multi-tenant platform; every bank is a tenant | Strong isolation and shared platform operations | CONFIRMED REQUIREMENT |
| C-002 | India-focused; INR default; English/Hindi UI strings | Target market | CONFIRMED REQUIREMENT |
| C-003 | Modular monolith first | Simpler delivery; extract modules later if justified | CONFIRMED REQUIREMENT |
| C-004 | Five portal surfaces: Platform Admin, Bank Admin, Head Office, Branch, Customer Internet Banking | One platform, distinct audiences | CONFIRMED REQUIREMENT — updated from four |
| C-005 | deny-by-default RBAC; no client-only authorization | Security baseline | CONFIRMED REQUIREMENT |
| C-006 | PostgreSQL is the system of record; no Firestore ledger | Financial correctness/query needs | CONFIRMED REQUIREMENT |
| C-007 | Backend Node.js + TypeScript via Next.js Route Handlers and `lib/` modules; frontend Next.js 16 + React 19 + TypeScript | Existing implementation; no JVM/PHP/Python backend | CONFIRMED REQUIREMENT — updated from NestJS/Spring wording |
| C-008 | RLS + `tenant_id` + app-scoped transactions | Defense in depth | CONFIRMED REQUIREMENT |
| C-009 | Synthetic data only in sandbox; no real customer data | Safety | CONFIRMED REQUIREMENT |
| C-010 | Sandbox adapters for external rails; no live NPCI/RBI/bureau connectivity | External dependency and licensing | CONFIRMED REQUIREMENT |
| C-011 | Bank owner signup bootstraps a bank; bank admins create employees; employees create customers | Approved onboarding hierarchy | CONFIRMED REQUIREMENT |
| C-012 | Money: PostgreSQL `NUMERIC`, integer paise with `BigInt` guards in the engine, validated decimal strings in APIs; no floats | Precision | CONFIRMED REQUIREMENT |
| C-013 | Append-only journals; reversals only; balanced debits/credits | Financial integrity | CONFIRMED REQUIREMENT |
| C-014 | Account numbers are `VARCHAR`; product type comes from a field, not the number | Configurability | CONFIRMED REQUIREMENT |
| C-015 | RFC 7807-style API problems with trace IDs | Consistent errors | CONFIRMED REQUIREMENT |
| C-016 | Health endpoint must not claim OK without a real DB | Honest operations | CONFIRMED REQUIREMENT |
| C-017 | Migrations are forward-only versioned SQL files applied by `npm run migrate` | Auditability | CONFIRMED REQUIREMENT |

## 2. Proposed decisions
| ID | Decision | Status |
|---|---|---|
| P-001 | Shared Postgres by default, dedicated Postgres per large/regulated tenant | PROPOSED DESIGN |
| P-002 | Transactional outbox for notifications/integration events | PROPOSED DESIGN |
| P-003 | Command/query separation for complex reporting | PROPOSED DESIGN |
| P-004 | Optimistic locking for mutable business records; row locks for posting/sequence paths | PROPOSED DESIGN |
| P-005 | Separate portal deployments/BFFs only when scale requires it | PROPOSED DESIGN |
| P-006 | Auth.js/custom OIDC service or managed IdP for production auth | OPEN DECISION (O-003) |
| P-007 | Containers/Kubernetes for production; no artifacts in Phase 1 | PROPOSED DESIGN |
| P-008 | OpenTelemetry + structured JSON logs in production | OPEN DECISION (O-017) |

## 3. Superseded decisions
| ID | Old decision | Superseded by |
|---|---|---|
| C-020 | Planning/documentation only; no code/DB/migrations/deploy | Phase 1 foundation implemented; later phases/deployments still gated |
| P-012 | Four Next.js apps/zones | Five portal route groups in one Next.js app today |
| P-013 | Docker Compose dev/K8s prod as confirmed | Local `npm run db:setup`; containers/K8s are future targets |

## 4. Open decisions
- O-003: Production auth provider — Auth.js/custom OIDC service vs managed IdP.
- O-017: Production observability stack.
- Production deployment topology and container/Kubernetes manifests.
- Named risk owners and sign-off for remaining phases.
