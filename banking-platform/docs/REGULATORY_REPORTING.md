# REGULATORY REPORTING

## 1. Purpose
Plan system support for regulatory/statutory reporting required of participating banks in India.

## 2. Status
`EXTERNAL DEPENDENCY` / `OPEN DECISION`. Exact reports, formats, frequencies, and thresholds are bank- and regulator-specific and must be confirmed by compliance.

## 3. Reporting approach (PROPOSED DESIGN)
- **Data foundation:** ledger, customer/KYC, transactions, loans, cash, exceptions, audit.
- **Report catalog:** configurable list of reports with owner, frequency, source query/model, approval, submission evidence.
- **Generation:** reproducible snapshots; parameterized by date range/branch/tenant.
- **Controls:** maker-checker for submission-ready packs, versioned report definitions, access control, audit.

## 4. Candidate report domains (illustrative)
| Domain | Examples (to be confirmed) |
|---|---|
| KYC/AML | CTR/STR/SAR workflows, CKYC status, high-risk accounts |
| Prudential/financial | Asset/liability summaries, NPA, liquidity, large exposures |
| Payments | UPI/NEFT/RTGS/IMPS reconciliation and exception reports |
| Customer ops | Dormant/unclaimed deposits, complaints, grievances |
| Security/incidents | CERT-In/incident reports as applicable |
| Tax/statutory | TDS/GST reporting inputs as applicable |

Do not treat examples as complete or mandated without confirmation.

## 5. Data lineage & quality
- Every report field maps to source tables/rules.
- Reconciliation checks before finalization.
- Exception report for missing/invalid data.
- Snapshot hash for generated report artifact.

## 6. Submission & evidence
- Store generated artifact metadata, checksum, generator, approver, submission reference.
- Do not auto-submit to regulator portals unless explicitly integrated and approved.
- Retain per bank policy/regulation.

## 7. Open decisions
- Report catalog and formats (O-011).
- Regulatory calendar and responsible officers.
- Filing integration requirements.