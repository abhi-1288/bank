# AI FEATURES (Optional Modules)

## 1. Principle (CONFIRMED REQUIREMENT)
AI modules are optional and advisory. **AI must never independently authorize payments, approve sensitive banking transactions, or override regulated decision-making processes.** Human review and auditable decision-making are required for consequential actions.

## 2. Candidate modules (PROPOSED DESIGN)

| Module | Use | Inputs | Output | Human control |
|---|---|---|---|---|
| Customer banking assistant | Answer FAQs, explain txns/features | Product/docs/txn metadata (masked) | Explanations, navigation help | No money movement; escalate to support |
| Spending analysis | Categorize/visualize spend | Customer's own txns | Insights/budgets | Informational only |
| Transaction explanations | "Why was I charged?" | Txn/fee metadata | Plain-language explanation | Based on ledger facts |
| Fraud detection assistance | Score anomalies | Txn/device/behavior signals | Risk score/alert | Analyst reviews; rules/workflow decide holds |
| Suspicious activity alerts | Prioritize AML/fraud queues | Alerts/cases | Triage suggestions | Compliance officer disposition required |
| Management analytics | Branch/product trends | Aggregated tenant data | Dashboards/forecasts | Decision support only |
| Branch performance analytics | KPIs/anomalies | Ops metrics | Insights | Manager review |
| Financial forecasting | Cash/liquidity projections | Historical aggregates | Forecast ranges | Treasury/HO review |
| Customer support assistant | Draft responses/summaries | Ticket context | Suggested reply | Agent approves/sends |

## 3. Guardrails
- No PII/model training on tenant data without explicit contract/legal basis (`EXTERNAL DEPENDENCY`).
- Tenant data isolation; no cross-tenant model context leakage.
- Prompt/output logging with masking for audit (as policy allows).
- PII redaction/minimization before model calls.
- Model/provider allowlist and data residency review.
- Confidence thresholds; low-confidence -> human.
- Explainability: show source data used for insights.
- Rate limits and abuse monitoring.

## 4. Prohibited uses
- Auto-approving KYC/loans/limits/high-risk actions.
- Auto-executing transfers/payments.
- Overriding maker-checker or RBAC.
- Making final SAR/STR/fraud determinations without human review.

## 5. Rollout
- Feature-flagged per tenant.
- Shadow mode evaluation before user-facing use.
- Bias/accuracy monitoring and feedback loop.

## 6. Open decisions
- Model hosting (in-region/approved vendor/on-prem) (O-AI-001).
- Data retention for prompts/responses (O-AI-002).