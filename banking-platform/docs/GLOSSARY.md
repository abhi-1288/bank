# GLOSSARY

| Term | Definition |
|---|---|
| Tenant / Bank Tenant | An independent participating bank on the platform. All tenant-owned data is isolated. |
| Tenant ID | Unique immutable identifier for a tenant; present on tenant-owned records. |
| Platform Admin | Operator-level administrator for provisioning/ops; not a bank employee and has no default access to tenant customer financial data. |
| Head Office | Bank's central administrative unit for a tenant. |
| IFSC | Indian Financial System Code identifying a bank branch for routing (11 chars). Stored as validated VARCHAR. |
| Customer ID | Unique bank-scoped identifier for a customer/person or legal entity; distinct from account numbers. |
| CIF | Customer Information File; industry term often used for customer master. BANK APP uses `customer_id` as canonical identifier (`PROPOSED DESIGN`). |
| Account Number | Unique identifier for a specific account/product instance. Stored as VARCHAR; generated per configurable scheme. |
| Product Type | Explicit classification (SAVINGS, CURRENT, FD, RD, LOAN, etc.). Authoritative over account-number pattern. |
| KYC | Know Your Customer identity/address verification process. |
| CKYC | Central KYC registry process (India) — integration-dependent. |
| AML | Anti-Money Laundering controls (monitoring, screening, reporting). |
| PEP | Politically Exposed Person; higher-risk KYC/AML category. |
| Maker-Checker | Control where initiator (maker) cannot be the final approver (checker) for restricted actions. |
| SoD | Segregation of Duties. |
| RBAC | Role-Based Access Control. |
| ABAC | Attribute-Based Access Control (e.g., branch/tenant/amount attributes). |
| Double-entry | Accounting method where every posted journal has balanced debits and credits. |
| Ledger | Immutable record of posted financial journal entries. |
| Sub-ledger | Product/customer-level ledger view reconciled to general ledger. |
| GL | General Ledger. |
| Journal Entry | Balanced financial posting header (debits = credits). |
| Journal Line | One debit or credit line within a journal entry. |
| Idempotency Key | Client-supplied unique key ensuring a money-movement request is processed at most once. |
| Reversal | A new compensating journal entry that negates a prior posted entry; original remains immutable. |
| Hold/Lien | Restriction on available balance (hold) or claim/encumbrance (lien). |
| Available Balance | Ledger balance minus holds/uncleared constraints per product rules. |
| Ledger Balance | Balance from posted entries. |
| NPA | Non-Performing Asset (loan classification). |
| EOD/BOD | End of Day / Beginning of Day processing. |
| NEFT/RTGS/IMPS | Indian electronic fund transfer rails. |
| UPI | Unified Payments Interface. |
| VPA | UPI Virtual Payment Address. |
| PSP | Payment Service Provider. |
| FASTag | NETC RFID toll tag; issuer operations are partner/bank-regulated. |
| DPDP | Digital Personal Data Protection (India). |
| CERT-In | Indian Computer Emergency Response Team; incident/reporting directions may apply. |
| PCI DSS | Payment Card Industry Data Security Standard (applicable where card data is handled). |
| RLS | PostgreSQL Row-Level Security. |
| PITR | Point-in-Time Recovery. |
| SQL migration runner | `scripts/migrate.mjs`, which applies `db/migrations/V*.sql` via `npm run migrate`. |
| SI | Standing Instruction (scheduled payment/transfer). |
| Mandate | Authorization for recurring/triggered debit (e.g., eNACH/UPI mandate) — integration dependent. |