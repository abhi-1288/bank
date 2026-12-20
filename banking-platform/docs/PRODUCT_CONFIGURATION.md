# PRODUCT CONFIGURATION

## 1. Purpose
Define how tenant banks configure products, rates, limits, fees, and workflows without code changes.

## 2. Config principles (PROPOSED DESIGN)
- Tenant-scoped configuration.
- Versioned and effective-dated.
- Maker-checker for sensitive changes (rates, limits, fees, GL mappings).
- Auditable before/after diff.
- Validation before activation.

## 3. Configurable objects

| Object | Examples |
|---|---|
| Product definition | product type, code, name, eligibility, currency, status |
| Interest rate schedule | slab/rate, effective date, compounding, day count |
| Fee/charge schedule | fixed/percent, min/max, GST handling, waiver rules |
| Limits | txn min/max, daily/monthly, channel limits, cooling period |
| Approval policy | thresholds, approver roles, SLA |
| Account numbering series | prefix/template/sequence/version |
| GL mapping | product event -> debit/credit GL accounts |
| Notifications | templates, triggers, channels |
| KYC rules | required docs by product/customer type/risk |
| Availability | channels, branch/segment eligibility |

## 4. Versioning
- `config_version` integer + `effective_from`/`effective_to`.
- Existing contracts/accounts continue with applicable version as per policy (fixed/floating).
- Changes create new version; no overwrite of historical version.

## 5. Governance
- Draft -> Review -> Approved -> Active -> Retired.
- Approval workflow required for production config changes.
- Emergency change process: restricted role, mandatory ticket/reason, post-facto review.

## 6. Validation
- Rate/fee numeric bounds.
- Effective date not in conflicting range (unless versioned).
- GL accounts exist and are active.
- Limit hierarchy consistency (per-txn <= daily <= monthly as applicable).
- Product cannot activate without mandatory config (GL map, numbering series, KYC rules).

## 7. Caching
- Config cached in Redis with tenant+product+version key.
- Cache invalidated on config activation.
- Source of truth remains PostgreSQL. 

## 8. Full Customizability (CONFIRMED REQUIREMENT)
The system is designed to be **fully customizable** by the tenant bank (Head Office) without vendor intervention.

| Feature | Customization Scope |
|---|---|
| **Branding** | Logo, colors, fonts, email/SMS templates, domain. |
| **Products** | Create new deposit/loan schemes, define interest tiers, fees. |
| **Workflows** | Define approval chains (e.g., "Loans > 50k need Regional Manager"). |
| **Roles** | Create custom roles (e.g., "Gold Loan Specialist") and assign permissions. |
| **Charges** | Configure fee schedules, tax rates, waivers. |
| **Documents** | Define required KYC docs per product/customer type. |
| **Notifications** | Edit templates for SMS/Email/Push; enable/disable events. |
| **Rules** | Set transaction limits, password policies, session timeouts. |
| **Integrations** | Enable/disable specific rails (e.g., turn off UPI for specific account types). |

All customizations are versioned, audited, and subject to maker-checker approval where sensitive.

 

## 9. Seed Data & Templates (PROPOSED DESIGN)
To support "immediate usability" and "customization", the system provides:
- **Default Templates**: Standard sets of Roles, Workflows, and Product Configs (e.g., "Standard Savings Account") that banks can clone and modify.
- **Master Data**: Pre-populated lists for Countries, Currencies, IFSC codes (updated periodically), and common Document Types.
- **Onboarding Wizard**: A guided flow for new tenants to set up their initial branding, admin user, and core products.

## 10. Data Management (PROPOSED DESIGN)
- **Import/Export**: Bulk upload tools for Branches, Employees, and existing Customers (CSV/Excel) with validation.
- **Migration**: Support for "Day 0" balance migration from legacy CBS.
 

## 11. Comprehensive Product Inventory (PROPOSED DESIGN)

This section defines the standard product catalog available for configuration.

### 11.1 Liability Products (Deposits)

| Product | Key Features | Configurable Parameters |
|---|---|---|
| **Savings Account** | Interest bearing, debit card, cheque book, net banking. | Min balance, interest rate (slab/flat), debit limits, ATM withdrawal limits. |
| **Current Account** | Non-interest bearing (usually), high txn limits, overdraft facility. | Min balance (high), OD limit, ledger folio charges, cash handling charges. |
| **Fixed Deposit (FD)** | Lump sum, fixed tenure, higher interest. | Tenure (7 days - 10 yrs), interest payout (monthly/qtrly/cumulative), premature penalty. |
| **Recurring Deposit (RD)** | Monthly installment, fixed tenure. | Installment amount, tenure, penalty for missed installment, TDS. |
| **Tax Saver FD** | 5-year lock-in, tax benefit. | Lock-in period (5 yrs), no premature withdrawal, no loan against deposit. |
| **Senior Citizen FD** | Higher interest rate for seniors. | Age criteria (60+), extra interest rate (e.g., +0.50%). |
| **NRE/NRO Savings** | For Non-Resident Indians. | Repatriability rules, interest rates, tax exemption (NRE). |
| **Corporate Salary** | Zero balance, benefits for employees. | Corporate tie-up ID, min salary credit, conversion to savings on job loss. |
| **Minor Account** | For < 18 years, operated by guardian. | Guardian linkage, turning major age (18), limit restrictions. |

### 11.2 Asset Products (Loans)

| Product | Key Features | Configurable Parameters |
|---|---|---|
| **Personal Loan** | Unsecured, multipurpose. | Min income, tenure (12-60 mos), interest rate (flat/reducing), processing fee. |
| **Home Loan** | Secured by property, long tenure. | LTV ratio, tenure (up to 30 yrs), floating/fixed rate, moratorium period. |
| **Car Loan** | Secured by vehicle. | LTV, tenure (up to 7 yrs), new/used car rates. |
| **Gold Loan** | Secured by gold ornaments. | LTV (per RBI), interest rate, bullet repayment/EMI, auction rules. |
| **Education Loan** | For studies, moratorium period. | Course type, collateral required (if > limit), repayment holiday. |
| **Business Loan (MSME)** | Working capital or term loan. | Turnover limit, GST registration req, collateral (CGTMSE). |
| **Loan Against FD** | Overdraft against own FD. | Margin (e.g., 10% over FD rate), max loan amount (90% of FD). |
| **Agriculture Loan** | Kisan Credit Card (KCC), crop loans. | Seasonality, interest subvention, repayment linked to harvest. |

### 11.3 Service & Payment Products

| Product | Key Features | Configurable Parameters |
|---|---|---|
| **Debit Card** | ATM withdrawals, POS, Online. | Daily ATM limit, POS limit, international usage (on/off), issuance fee. |
| **Credit Card** | Unsecured credit line. | Credit limit, billing cycle, min due %, interest rate, reward points. |
| **UPI** | Instant 24/7 transfer. | Daily limit (e.g., 1L), per-txn limit, P2P/P2M enabled. |
| **NEFT/RTGS** | Bank-to-bank transfer. | Min/Max amount (RTGS min 2L), timings, charges. |
| **Cheque Book** | Paper-based payment. | Leaves per book (20/50/100), charges per leaf, stop payment fee. |
| **Demand Draft** | Guaranteed payment instrument. | Commission charges, cancellation charges, revalidation rules. |
| **Locker** | Safe deposit box. | Size (Small/Med/Large), annual rent, security deposit (FD). |
| **FASTag** | Toll payment. | Wallet min balance, recharge limits, tag issuance fee. |

### 11.4 Charges & Fees (Common)

| Fee Type | Description | Configurable Parameters |
|---|---|---|
| **SMS Alerts** | Quarterly fee for SMS. | Amount (e.g., 15+GST), waiver for salary accounts. |
| **Cheque Return** | Penalty for bounced cheque. | Amount (e.g., 500), different for inward/outward. |
| **Min Balance** | Penalty for not maintaining AMB. | Shortfall calculation method, max penalty cap. |
| **Account Closure** | Fee if closed early. | Free period (e.g., 14 days), amount after period. |
| **Duplicate Statement** | Fee for physical statement. | Amount per page/statement. |
| **Stop Payment** | Fee to stop a cheque. | Amount per instruction. |
| **Card Replacement** | Fee for lost card. | Amount (e.g., 200). |
| **Cash Handling** | Fee for large cash deposits. | Free limit (e.g., 1L/day), charge per 1000 thereafter. |

*Note: All rates and fees are "Example/Default" and must be configured by the tenant bank.*


## 12. Feature Flags & Toggles (PROPOSED DESIGN)
To support phased rollout and tenant-specific customization:
- **Scope**: Global (Platform), Tenant (Bank), Branch, or User-segment.
- **Types**: Boolean (On/Off), Percentage (Rollout), Allowlist (Beta users).
- **Examples**:
  - `enable_upi_lite` (Tenant-level)
  - `new_dashboard_ui` (Percentage rollout)
  - `maintenance_mode` (Global/Platform)
- **Management**: Managed via Head Office Portal (Tenant scope) or Platform Admin (Global scope).
 

## 13. Card Variants & Rules (PROPOSED DESIGN)

The system supports configurable card products (BIN ranges, network, type).

### 13.1 Card Types
| Type | Description | Key Config |
|---|---|---|
| **Debit Card** | Linked to Savings/Current account. | Daily ATM/POS limit, International usage, Contactless (NFC). |
| **Credit Card** | Linked to credit line. | Credit limit, Billing cycle, Interest-free period, Reward points. |
| **Prepaid Card** | Linked to prepaid wallet. | Reloadable (Y/N), KYC limits (Min/Full KYC), Expiry. |

### 13.2 Card Rules
- **Issuance**: Eligibility check (Age, Account balance, KYC status).
- **Limits**: Default limits per variant (e.g., Platinum vs Classic).
- **Validity**: Default validity period (e.g., 5 years).
- **Controls**: Block/Unblock, Replace, Re-PIN, Set Limits (Channel-wise).
 

## 14. Interest, Limits & Simulators (PROPOSED DESIGN)

### 14.1 Interest Rates
- **Types**: Flat, Reducing Balance (Daily/Monthly/Yearly rest).
- **Tiers**: Slab-based (e.g., Savings balance > 1L gets higher rate).
- **Repo Linked**: External benchmark (Repo Rate) + Spread.
- **Schedule**: Effective dates for rate changes.

### 14.2 Limits
- **Transaction Limits**: Min/Max per transaction, Daily/Weekly/Monthly caps.
- **Count Limits**: Max number of transactions per period (e.g., 5 free ATM txns).
- **Channel Limits**: Separate limits for ATM, POS, E-com, UPI.

### 14.3 Calculators & Simulators (User Tools)
- **FD Calculator**: Input Principal, Tenure, Rate -> Output Maturity Amount, Interest.
- **RD Calculator**: Input Monthly Installment, Tenure, Rate -> Output Maturity.
- **Loan EMI Calculator**: Input Amount, Rate, Tenure -> Output EMI, Total Interest, Amortization Schedule.
- **Eligibility Calculator**: Input Income, Age, Obligations -> Output Max Loan Amount.

*Note: Simulators are for estimation only; actual values depend on execution time and policies.*
 

## 15. Service Request (SR) Catalog (PROPOSED DESIGN)

All service requests follow a standard workflow: **Initiate -> (Approve) -> Process -> Close**.

| SR Type | Category | Workflow | SLA (Example) |
|---|---|---|---|
| **Cheque Book Request** | Account | Auto-approve (if eligible) -> Print -> Dispatch | 3 Days |
| **Stop Cheque** | Account | Immediate Block -> Confirmation | Instant |
| **Address Change** | Profile | Upload Proof -> Verify -> Approve -> Update | 2 Days |
| **Nominee Update** | Account | Input Details -> OTP/Auth -> Update | Instant |
| **Statement Request** | Account | Generate PDF -> Email/Download | Instant |
| **FD Closure** | Deposit | Verify -> Approve (if premature) -> Payout | 1 Day |
| **Dispute/Chargeback** | Cards/Payments | Log -> Investigate -> Credit/Deny | 45 Days (Regulatory) |
| **Debit Card Block** | Cards | Immediate Block | Instant |
| **Limit Increase** | Cards/Account | Request -> Risk Check -> Approve | 1 Day |
| **Loan Closure Cert** | Loans | Verify Dues -> Generate NOC | 3 Days |
| **Tax Certificate** | Deposits | Generate PDF (Form 16A/Interest Cert) | Instant |
| **Locker Surrender** | Lockers | Inspect -> Collect Keys -> Refund Deposit | 1 Day |

*Note: SLAs are configurable per tenant.*
 

## 16. User-Facing Terminology (UX Guidelines)

To ensure "Bank Grade Clarity" and avoid technical jargon:

| Technical Term | User-Facing Label | Context |
|---|---|---|
| **Tenant** | Bank / Institution | Never show "Tenant" to end users. |
| **KYC (Know Your Customer)** | Identity Verification / Verify Identity | Use "Verify Identity" for actions. |
| **AML (Anti-Money Laundering)** | Security Check / Compliance Review | "Your transaction is under security review." |
| **Beneficiary** | Recipient / Saved Contact | "Add a new recipient." |
| **VPA (Virtual Payment Address)** | UPI ID | "Enter UPI ID." |
| **Uncleared Balance** | Pending Deposit | "Funds from recent deposits not yet available." |
| **Lien / Hold** | Funds on Hold | "₹5000 on hold for ATM withdrawal." |
| **Disbursement** | Loan Transfer / Payout | "Loan amount transferred to your account." |
| **Maturity** | End Date / Payout Date | "FD matures on..." |
| **OTP (One Time Password)** | Verification Code | "Enter the code sent to your mobile." |
| **2FA / MFA** | Two-Step Verification | "Extra security step." |
| **Dormant** | Inactive | "Your account is inactive due to no transactions." |
| **Ledger Balance** | Total Balance | "Total balance including pending items." |
| **Available Balance** | Available to Spend | "Money you can use right now." |
