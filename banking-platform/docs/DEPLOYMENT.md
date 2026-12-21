# DEPLOYMENT

## 1. Current state
- The implemented app runs locally on Windows with `npm run dev` (Next.js on port 3000).
- Local PostgreSQL is configured by `npm run db:setup`; migrations are applied by `npm run migrate`.
- Redis is optional via `REDIS_URL`, with an in-memory fallback.
- There are no Dockerfiles, Compose files, Kubernetes manifests, or CI workflows in Phase 1.

## 2. Environments
| Environment | Current/future use |
|---|---|
| Dev (local Windows) | Local PostgreSQL + Next.js dev server; current |
| Test/CI | Vitest locally; CI pipeline is future work |
| Staging | Future target |
| Production | Future target; requires approval |

## 3. Reference topology (future)
```text
Internet
  -> WAF/CDN/Load Balancer (TLS)
    -> Next.js app with five portal route groups (future stateless replicas)
      -> PostgreSQL (primary + replica/PITR)
      -> Redis (HA)
      -> Object Storage (private)
      -> Secrets Manager/KMS
      -> Observability stack
```

Current topology is one Next.js deployment in a single Node.js process; no separate Spring Boot API or gateway exists.

## 4. Containerization (future)
- Multi-stage Dockerfiles, non-root runtime user, minimal base image.
- Health/readiness endpoints: `/api/health` exists; `/ready` does not.
- Config via env/secrets; no baked secrets.
- Image scanning in CI once configured.

## 5. Kubernetes (future, where justified)
- Separate namespaces per environment.
- Deployments for the app and workers; HPA for stateless replicas.
- NetworkPolicies deny-by-default; ingress with TLS/WAF.
- Secrets via external secrets manager/KMS.
- Rolling updates and readiness/liveness probes.

## 6. Release checklist (future)
1. Run `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`.
2. Apply migrations with `npm run migrate` in a controlled window.
3. Verify `/api/health` returns `ok` against the target database.
4. Confirm secrets/env and backup/PITR readiness.
5. Obtain explicit production approval.

## 7. Explicit non-goals for Phase 1
- No production deployment.
- No live NPCI/RBI/bureau integrations.
- No real customer data.
- No claim of regulatory compliance.
