# PRODUCT CATALOG

## 1. Purpose
Catalog banking products/services in scope. Each item is labeled with delivery note and dependency.

## 2. Deposit products (CONFIRMED REQUIREMENT)

| Product | Key capabilities | Notes |
|---|---|---|
| Savings account | Interest, limits, nominee, statements, holds | Configurable by tenant/product |
| Current account | Business txns, higher limits, overdraft optional (`OPEN DECISION`) | Overdraft needs credit policy |
| Fixed deposit (FD) | Term, rate, maturity, premature closure, TDS hooks | Interest calc versioned |
| Recurring deposit (RD) | Installment schedule, penalties, maturity | SI integration |
| Sweep-in deposit | Linked sweep rules | Requires rule engine config |
| Joint accounts | Multiple holders, operating mode | Mandate rules required |
| Minor accounts | Guardian linkage, restrictions | KYC/rule constraints |
| Senior citizen deposits | Rate/benefit variants | Eligibility rules |
| Nominee management | Add/update nominee per account/product | Legal workflow/audit |
| Maturity instructions | Renew/payout/transfer | Auto-processing at maturity |

## 3. Card products (CONFIRMED REQUIREMENT)
- Debit cards, ATM cards, credit cards.
- Lifecycle: request, issuance, activation, replacement, renewal, block/unblock, close.
- Controls: PIN management (Green PIN via authorized infra), limits, international usage controls, channel controls.
- Disputes/chargebacks tracked.
- **EXTERNAL DEPENDENCY:** card processor/network, PCI scope, PIN/OTP services.

## 4. Loan products (CONFIRMED REQUIREMENT)
- Personal, home, car, gold, FD-backed, education, business, agricultural, LAP.
- Capabilities: application, KYC/income docs, underwriting workflow, sanction, disbursement, schedule, repayment, prepayment/foreclosure, overdue, NPA, collateral (where applicable).
- Calculations: EMI, interest, penal charges, amortization schedule; versioned.
- **EXTERNAL DEPENDENCY:** bureau checks, legal/valuation, collateral registries as applicable.

## 5. Payments and transfers (CONFIRMED REQUIREMENT)
- Internal transfers (within tenant) — core.
- Beneficiary management.
- NEFT/RTGS/IMPS/UPI — via authorized integrations (`EXTERNAL DEPENDENCY`).
- Limits, cooling period, OTP/step-up, scheduling/SI.

## 6. Other services (CONFIRMED REQUIREMENT)
| Service | Notes |
|---|---|
| Cheque books | Request/issue/dispatch/tracking |
| Cheque clearing | Inward/outward clearing workflows; integration dependent |
| Stop cheque | Validate status/window; charges per policy |
| Demand drafts | Request/issue/cancel/revalidate per policy |
| Bank guarantees | Non-funded; approval/legal docs; `EXTERNAL DEPENDENCY` for formats |
| Letters of credit | Trade finance; specialized; `EXTERNAL DEPENDENCY` |
| Purchase order management | Separate module; non-core banking ledger impact limited |
| FASTag | Issuance/recharge/status via authorized NETC partner (`EXTERNAL DEPENDENCY`) |
| UPI | VPA/link/manage/pay/collect per partner capabilities (`EXTERNAL DEPENDENCY`) |

## 7. Additional modules (CONFIRMED REQUIREMENT)
Beneficiaries, disputes, refunds, freeze/unfreeze, debit/credit freeze, lien, SI/auto payments, nominee, deceased/claim settlement, corporate banking/business accounts/multiple signatories/bulk salary/vendor payments, lockers, pension, forex/international, insurance/MF distribution, day open/close, cash vault, teller reconciliation, employee attendance/tasks, branch inspection, dormant accounts, unclaimed deposits, suspense account management, regulatory reporting, fraud case management, customer device management, multilingual (English/Hindi).

## 8. License/integration markers
| Item | Marker |
|---|---|
| UPI/IMPS/NEFT/RTGS | Authorized bank/payment partner + compliance |
| Card issuance/PIN | Card processor/network + PCI scope |
| FASTag | NETC issuer/partner |
| Insurance distribution | IRDAI/partner licensing as applicable |
| Mutual funds | AMFI/partner/distribution model as applicable |
| Forex/remittance/trade finance | RBI/FEMA/bank license scope |
| Aadhaar eKYC | UIDAI/RBI permitted flow |
| SMS | DLT registration/templates |

All above are `EXTERNAL DEPENDENCY` / bank-scope decisions; BANK APP provides workflows/integration hooks.