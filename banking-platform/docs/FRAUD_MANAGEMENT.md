# FRAUD & RISK MANAGEMENT

## 1. Purpose
Detect, triage, and manage suspected fraud and suspicious activity across channels.

## 2. Scope (CONFIRMED REQUIREMENT)
- Fraud detection assistance.
- Suspicious activity monitoring.
- Fraud case management.
- Alerts on login/device/transaction anomalies.

## 3. Signals (PROPOSED DESIGN)
| Signal | Examples |
|---|---|
| Identity | new device, impossible travel, MFA failures, SIM-change indicator (if available) |
| Transaction | velocity, unusual amount, new beneficiary + high value, off-hours, geolocation mismatch |
| Account | repeated failed PIN/OTP, rapid profile changes, multiple freeze/unfreeze attempts |
| Channel | bot patterns, rate-limit hits, abnormal API usage |

FingerprintJS is an optional risk signal only; not biometric/MFA replacement (CONFIRMED).

## 4. Risk actions
- Allow / step-up auth / soft block / hold for review / hard block (by rule and permission).
- Create fraud case and alert.
- Notify customer via registered channels.
- Place hold/lien or freeze per policy (with audit).

## 5. Case management
- Case states: `NEW -> TRIAGED -> INVESTIGATING -> ACTION_TAKEN -> CLOSED / FALSE_POSITIVE`.
- Evidence: events, transactions, device/session data, customer communications, analyst notes.
- Maker-checker for high-impact actions (account freeze/unfreeze, reversal recommendation) per policy.
- SLA tracking and escalation.

## 6. AML linkage (EXTERNAL DEPENDENCY)
- Suspicious cases may feed AML review/STR-SAR workflows as per bank compliance process.
- System supports case data, audit trail, and reporting exports; final filing is bank/compliance responsibility.

## 7. Rules & tuning
- Tenant-configurable rules/thresholds.
- Versioned rule sets.
- Simulation/backtesting on historical data (sanitized) before activation.

## 8. Metrics
- Alert volume, false positive rate, time to triage, confirmed fraud losses, rule hit rates.