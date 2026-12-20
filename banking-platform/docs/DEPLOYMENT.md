# DEPLOYMENT

## 1. Deployment models (CONFIRMED REQUIREMENT)
- Docker for containerization.
- Kubernetes where justified.
- Supports shared PostgreSQL infra (strong isolation) and dedicated PostgreSQL per bank.

## 2. Environments
Dev (local Windows + Docker), Test/CI, Staging, Production (see DATABASE_ENVIRONMENTS.md).

## 3. Reference production topology (PROPOSED DESIGN)
```text
Internet
  -> WAF/CDN/Load Balancer (TLS)
    -> Next.js portals (customer/branch/HO/admin) [separate deployments]
    -> Spring Boot API (modular monolith) [stateless replicas]
      -> PostgreSQL (primary + replica/PITR)
      -> Redis (HA)
      -> Object Storage (private)
      -> Secrets Manager/KMS
      -> Observability stack
```

## 4. Docker
- Multi-stage Dockerfiles (build/runtime).
- Non-root runtime user, minimal base image.
- Health/readiness endpoints.
- Config via env/secrets; no baked secrets.
- Image scanning in CI.

## 5. Kubernetes (where justified)
- Separate namespaces per environment.
- Deployments for API and each portal.
- HPA for stateless services.
- PodDisruptionBudgets, resource requests/limits.
- NetworkPolicies (deny-by-default).
- Ingress with TLS; WAF integration.
- Secrets via external secrets manager/KMS.
- Rolling updates; readiness gates.

## 6. CI/CD (PROPOSED DESIGN)
- CI: lint, unit/integration tests, SAST/SCA/secret/image scan, build.
- CD: promote same artifact/image dev->staging->prod.
- Flyway migrate as controlled release step.
- Manual approval gate for production.

## 7. Configuration & secrets
- Env-specific config maps/secrets.
- Rotate DB/Redis/API keys/certificates.
- Never log secrets.

## 8. Rollback
- App rollback to previous image (schema compatible).
- DB forward-fix preferred; PITR for catastrophic cases.

## 9. Go-live checklist
- TLS/WAF/DNS configured.
- Backups/PITR verified.
- Monitoring/alerts active.
- Runbooks available.
- Pen test and DR drill completed.
- Compliance/bank sign-off recorded. 

## 10. Detailed Go-Live Checklist (PROPOSED DESIGN)

### 10.1 Infrastructure & Security
- [ ] **TLS**: Valid certificates installed; HSTS enabled; TLS 1.2/1.3 only.
- [ ] **WAF**: Web Application Firewall active; rules tuned; DDoS protection on.
- [ ] **Network**: DB/Redis in private subnets; no public access; Security Groups/NACLs least-privilege.
- [ ] **Secrets**: No hardcoded secrets; all secrets in Vault/Secrets Manager; rotation policy set.
- [ ] **Access**: MFA enforced for all admin/ops access; VPN/Bastion configured.

### 10.2 Data & Integrity
- [ ] **Backups**: Automated backups running; PITR enabled; restore test passed.
- [ ] **Migration**: Flyway schema applied successfully; no pending migrations.
- [ ] **Data**: Master data seeded (GL accounts, roles, products); test data cleared.
- [ ] **Reconciliation**: Opening balances reconciled (if migration).

### 10.3 Application & Ops
- [ ] **Health Checks**: `/health` and `/ready` endpoints returning 200.
- [ ] **Logging**: Structured logs flowing to aggregator; PII masking verified.
- [ ] **Monitoring**: Dashboards (CPU, Mem, DB, Error Rate) active; Alerts (PagerDuty/Email) tested.
- [ ] **Runbooks**: Incident response, rollback, and restore runbooks accessible to Ops.
- [ ] **Performance**: Load test passed for expected peak TPS.

### 10.4 Compliance & Business
- [ ] **Audit**: Audit logging verified for critical flows (Login, Transfer, Admin).
- [ ] **RBAC**: Roles/Permissions verified; SoD enforced.
- [ ] **Sign-off**: UAT sign-off, Security sign-off, Compliance sign-off recorded.
- [ ] **Support**: Helpdesk/Support channel ready; L1/L2 escalation matrix defined.

**Go/No-Go Decision**: All critical items must be checked. Any exception requires Risk Acceptance signature.
 

## 11. Pilot / Controlled Rollout Plan (PROPOSED DESIGN)

**Strategy**: "Canary" style rollout by Tenant/Branch to minimize blast radius.

### Phase A: Internal Pilot (T-7 Days)
- **Scope**: Internal employees only (Dogfooding).
- **Environment**: Staging (Prod-like) or Prod (Internal Tenant).
- **Actions**: Create accounts, perform txns, test all workflows.
- **Goal**: Catch UX/functional bugs before real customers.

### Phase B: Limited Pilot (Day 1-3)
- **Scope**: 1 Branch, limited customer set (e.g., "Friends & Family" or specific segment).
- **Limits**: Low transaction limits (e.g., ₹10k/day).
- **Monitoring**: Hyper-care monitoring (War room), daily reconciliation.
- **Go/No-Go**: Review error rates and feedback after Day 3.

### Phase C: Soft Launch (Day 4-14)
- **Scope**: All branches, but new customers only (or opt-in).
- **Limits**: Standard limits.
- **Actions**: Monitor performance, support tickets, reconciliation.
- **Rollback Trigger**: Critical financial error or security breach -> Rollback immediately.

### Phase D: General Availability (Day 15+)
- **Scope**: All customers, full migration.
- **Marketing**: Public announcement.
- **Support**: Standard SLA.

**Rollback Plan**:
- If critical issue in Phase B/C: Disable new registrations, pause transactions, revert to previous system (if migration) or maintenance mode. Data reconciliation required before retry.
