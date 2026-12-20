# TECH STACK

## 1. Confirmed stack (CONFIRMED REQUIREMENT)

| Layer | Choice |
|---|---|
| Backend | Java + Spring Boot |
| Frontend | Next.js + React + TypeScript |
| Core DB | PostgreSQL |
| Migrations | Flyway |
| Cache | Redis |
| Deployment | Docker, Kubernetes where justified |

## 2. Proposed detailed stack (PROPOSED DESIGN)

### 2.1 Backend
| Concern | Proposed choice | Rationale |
|---|---|---|
| Java | Java 21 LTS | LTS, virtual threads option, strong ecosystem |
| Spring Boot | 3.x (latest stable at implementation start) | Security, data, validation, observability |
| Build | Maven (or Gradle; pick one before Phase 1) | Reproducible builds; `OPEN DECISION` |
| API | Spring Web MVC (virtual threads optional) / REST | Mature; fits modular monolith |
| Validation | Jakarta Validation + domain validators | Input + invariant enforcement |
| Persistence | Spring Data JPA + JDBC for hot ledger paths | Productivity + control for posting SQL |
| DB driver | PostgreSQL JDBC | Standard |
| Migrations | Flyway | Confirmed |
| Auth | Spring Security + OAuth2 Resource Server; Authorization Server or external IdP | OIDC/OAuth2 |
| Docs | OpenAPI 3 (springdoc) | API contract |
| Mapping | MapStruct (or manual) | Controlled DTO mapping |
| Testing | JUnit 5, Mockito, Testcontainers, Spring Boot Test | Real Postgres/Redis in tests |
| Observability | Micrometer, OpenTelemetry, Logback JSON | Metrics/traces/logs |

### 2.2 Frontend
| Concern | Proposed choice | Rationale |
|---|---|---|
| Framework | Next.js (App Router) + React + TypeScript | Confirmed; SSR/secure BFF patterns |
| UI | Component library + design tokens (Tailwind/Radix/shadcn-style or equivalent) | Accessible, consistent; final choice Phase 0/1 |
| Forms | React Hook Form + Zod | Strong validation |
| Data fetching | TanStack Query / server actions where safe | Caching/mutations |
| Charts | Recharts/ECharts (accessible config) | Dashboards |
| Tables | TanStack Table | Server-side pagination/filtering |
| i18n | next-intl or equivalent | English/Hindi |
| Testing | Vitest/Jest, React Testing Library, Playwright | Unit/integration/e2e |

### 2.3 Data/infrastructure
| Concern | Proposed choice | Rationale |
|---|---|---|
| PostgreSQL | 16+ (latest stable supported by provider) | RLS, JSONB, partitioning, mature |
| Redis | 7+ | Cache/rate limit/ephemeral state |
| Object storage | S3-compatible (MinIO dev; approved prod) | Private docs/images |
| Secrets | Vault/cloud secrets manager/K8s secrets with KMS | No secrets in code |
| CI/CD | GitHub Actions/GitLab CI (TBD) | Build/test/scan/deploy |
| Containers | Docker, multi-stage builds | Confirmed |
| Orchestration | Kubernetes where justified | Confirmed |
| WAF/CDN | Managed WAF/CDN in front of public portals | DDoS/TLS/edge controls |

## 3. Version/compatibility policy (PROPOSED DESIGN)
- Use LTS/stable versions at implementation start; pin in lockfiles.
- No end-of-life runtime in production.
- Dependabot/Renovate with security review.
- DB migrations must be forward-compatible with rolling app deploys.

## 4. Explicit non-choices
- Firebase Firestore as core financial ledger — **not used** (CONFIRMED).
- Floating-point money types — **not used**.
- Shared mutable spreadsheet/manual ledger as source of truth — **not used**.

## 5. Open decisions
- Maven vs Gradle (O-STACK-001).
- Exact UI component stack (O-STACK-002).
- Managed IdP vs self-hosted auth server (O-003).
- Observability stack vendor/self-hosted (O-017).