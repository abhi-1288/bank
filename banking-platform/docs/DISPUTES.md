# DISPUTES, COMPLAINTS & CHARGEBACKS

## 1. Purpose
Manage customer complaints, transaction disputes, chargebacks, and refunds with auditable workflows.

## 2. Case types (PROPOSED DESIGN)
- Transaction dispute (unauthorized/fraud/duplicate/failed but debited).
- Service complaint (card, branch service, delay, statement, etc.).
- Chargeback (card/UPI/rail-specific as applicable) (`EXTERNAL DEPENDENCY`).
- Refund tracking.

## 3. Lifecycle
`RECEIVED -> ACKNOWLEDGED -> INVESTIGATING -> PENDING_INFO -> RESOLVED/REJECTED -> REFUNDED/CLOSED`

SLA timers by category (tenant-configurable; regulatory where applicable).

## 4. Workflow
- Customer/staff creates case with evidence.
- Case linked to customer/account/transaction/payment instruction.
- Investigation tasks assigned; maker-checker for financial adjustments/refunds.
- Resolution outcomes: no action, credit adjustment, reversal, refund, chargeback filed, denied with reason.
- All actions audited.

## 5. Financial handling
- Refunds/adjustments posted via ledger reversal/adjusting entries (never direct balance edit).
- Provisional credit supported by policy (`PROPOSED DESIGN`).
- External chargeback status tracked from partner/network.

## 6. Customer communication
- Acknowledgement, status updates, resolution notification (see NOTIFICATIONS.md).
- Clear reason codes and next steps.

## 7. Reporting
- Open cases by age/SLA.
- Dispute reason trends.
- Refund amounts and turnaround time.
- Regulatory complaint reporting inputs as required. 

## 8. Case Types & SLAs (PROPOSED DESIGN)

| Case Type | Description | SLA (Target) | Owner |
|---|---|---|---|
| **Failed Txn (Auto)** | Debited but not credited; auto-recon. | T+1 Day | System/Ops |
| **Failed Txn (Manual)** | Needs investigation. | T+5 Days | Ops Team |
| **Unauthorized/Fraud** | Customer denies txn. | Immediate Block; T+90 Days (RBI) | Fraud Team |
| **Service Complaint** | Rude staff, delay, etc. | 7 Days | Branch Mgr |
| **Chargeback** | Card/UPI dispute via network. | Network timelines (45-90 days) | Card Ops |

## 9. Chargeback Workflow (Simplified)

1.  **Claim**: Customer reports unauthorized txn.
2.  **Block**: Card/Account blocked immediately.
3.  **Evidence**: Collect logs, IP, device info, merchant data.
4.  **Representment**: Submit to network/partner (if defending) or Accept (refund).
5.  **Decision**: Network rules.
6.  **Settlement**: Credit/Debit customer based on outcome.

## 10. Refund & Adjustment Rules
- **Source of Truth**: Ledger. Refund = New Credit Transaction.
- **Provisional Credit**: Allowed for small-value fraud cases (policy-based) pending investigation.
- **Final Credit**: After investigation confirms bank error/fraud.
- **Rejection**: If customer liable (e.g., shared OTP), deny with evidence.
 

## 11. Case State Machine & Escalation (PROPOSED DESIGN)

```text
RECEIVED -> ACKNOWLEDGED -> INVESTIGATING -> PENDING_INFO (Customer/Partner)
                                      \-> RESOLVED (Refunded/No Action/Denied)
                                      \-> ESCALATED -> RESOLVED
PENDING_INFO -> INVESTIGATING (on info received)
PENDING_INFO -> CLOSED_NO_RESPONSE (after timeout)
```

### Escalation Matrix
| Level | Trigger | Escalate To | SLA |
|---|---|---|---|
| **L1** | Case created | Branch/Support Team | Ack < 24h |
| **L2** | SLA breach (50%) or complex case | Branch Manager / Ops Lead | Resolve < 50% SLA |
| **L3** | SLA breach (100%) or regulatory complaint | HO / Nodal Officer | Resolve < 100% SLA |
| **L4** | Ombudsman / Legal | Compliance/Legal Head | As per regulatory timeline |

**Rules**:
- Regulatory complaints (RBI Ombudsman) flagged as `CRITICAL` and routed to Nodal Officer immediately.
- Customer must be notified at each state change.
- All escalations audited.
