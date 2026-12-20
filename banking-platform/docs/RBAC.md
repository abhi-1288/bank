# RBAC & ACCESS CONTROL

## 1. Principles (CONFIRMED REQUIREMENT)
- Use granular RBAC and, where necessary, ABAC.
- Designation does **not** equal permissions.
- Tenant isolation is mandatory.
- No self-approval for restricted financial/administrative actions.
- Platform admins have no automatic access to tenant customer financial information.

## 2. Access model

### 2.1 Subjects
- Platform user (operator)
- Employee user (bank HO/branch)
- Customer user (retail/corporate)
- Service account (integration/job) — tightly scoped

### 2.2 Dimensions
- **Role**: named bundle of permissions.
- **Permission**: atomic capability (`resource:action`).
- **Scope**: platform / tenant / branch / customer-self / account-owner.
- **Attributes (ABAC)**: tenant_id, branch_id, department, amount, risk level, ownership, business hours, device trust, approval state.

## 3. Permission naming (PROPOSED DESIGN)
Format: `domain.resource.action[.scope]`

Examples:
- `tenant.branch.create`
- `tenant.employee.transfer.approve`
- `branch.customer.kyc.verify`
- `branch.cash.deposit.post`
- `ledger.journal.reverse.approve`
- `customer.transfer.create`
- `platform.tenant.provision`

## 4. Role types (PROPOSED DESIGN)
| Type | Examples | Scope |
|---|---|---|
| Platform roles | PlatformSuperAdmin, PlatformOps, PlatformSupport (restricted) | platform |
| HO roles | HOBankAdmin, HOComplianceOfficer, HORiskOfficer, HOAuditor, HOOpsManager | tenant |
| Branch roles | BranchManager, Teller, CustomerServiceOfficer, BranchOpsOfficer | tenant+branch |
| Customer roles | RetailCustomer, CorporateInitiator, CorporateApprover, CorporateViewer | tenant+customer/corporate entity |

Roles are configurable per tenant; system templates provided as seeds (not hard-coded immutable business policy).

## 5. Departments and designations (CONFIRMED REQUIREMENT)
The specification must include all departments/designations below. They are **configurable master data**; permissions are assigned via roles.

### 1. Top Management & Leadership
- Chief Executive Officer (CEO)
- Managing Director (MD)
- Executive Director (ED)
- Chief Financial Officer (CFO)
- Chief Operating Officer (COO)
- Chief Technology Officer (CTO)
- Chief Risk Officer (CRO)
- Chief Compliance Officer (CCO)
- Board of Directors
- General Manager (GM)
- Deputy General Manager (DGM)
- Assistant General Manager (AGM)

### 2. Branch Management
- Branch Manager
- Assistant Branch Manager
- Operations Manager
- Service Manager
- Relationship Manager (RM)
- Branch Head

### 3. Customer Service & Front Office
- Customer Service Officer (CSO)
- Customer Service Representative (CSR)
- Teller / Bank Teller
- Cash Officer
- Personal Banker
- Front Desk Executive
- Account Opening Officer
- Customer Relationship Executive (CRE)

### 4. Cash & Transaction Operations
- Cashier
- Head Cashier
- Vault Custodian
- Transaction Processing Officer
- Clearing Officer
- Payment Processing Officer
- Remittance Officer

### 5. Loans & Credit Department
- Loan Officer
- Credit Officer
- Credit Analyst
- Loan Processing Officer
- Loan Documentation Officer
- Credit Manager
- Recovery Officer
- Collections Officer
- Underwriting Officer
- Mortgage Loan Officer

### 6. Accounts, Finance & Audit
- Accountant
- Senior Accountant
- Accounts Officer
- Financial Analyst
- Internal Auditor
- External Auditor
- Treasury Officer
- Reconciliation Officer
- Tax Officer

### 7. Compliance, Risk & Legal
- Compliance Officer
- Risk Analyst
- Risk Manager
- Anti-Money Laundering (AML) Officer
- KYC Officer
- Fraud Investigation Officer
- Legal Advisor
- Legal Officer
- Vigilance Officer

### 8. IT & Technology Department
- IT Manager
- IT Support Engineer
- System Administrator
- Network Administrator
- Database Administrator (DBA)
- Cybersecurity Analyst
- Information Security Officer
- Software Developer
- Core Banking System Administrator
- Digital Banking Manager

### 9. Sales & Marketing
- Sales Officer
- Marketing Manager
- Business Development Officer (BDO)
- Relationship Officer
- Wealth Manager
- Investment Advisor
- Insurance Officer

### 10. Trade Finance & International Banking
- Trade Finance Officer
- Foreign Exchange Officer
- Forex Dealer
- International Banking Officer
- Letter of Credit (LC) Officer
- Documentary Collection Officer

### 11. HR & Administration
- HR Manager
- HR Officer
- Recruitment Officer
- Training & Development Officer
- Payroll Officer
- Administrative Officer
- Office Administrator

### 12. Security & Physical Operations
- Security Officer
- Security Guard
- ATM Officer
- ATM Custodian

### 13. Specialized Banking Roles
- Priority Banking Manager
- Corporate Banking Manager
- Retail Banking Manager
- Investment Banking Analyst
- Private Banker
- NRI Banking Officer
- Treasury Manager
- Asset Manager
- Liability Manager
- Branch Credit Head

## 6. ABAC rules (PROPOSED DESIGN)
- `tenant_id` must equal authenticated tenant.
- Branch-scoped roles require matching `branch_id` for branch operations.
- Customer can access only resources linked to own `customer_id`.
- Amount-based actions require limit checks (role limit + product limit + approval threshold).
- High-risk actions require recent MFA/re-auth.

## 7. SoD / toxic combinations (PROPOSED DESIGN)
Examples to enforce:
- Maker cannot approve own KYC/account opening/loan/transfer/limit change.
- Teller cannot approve own cash adjustment/reversal above threshold.
- User admin cannot grant self privileged role without second approver.
- Reconciliation maker cannot approve own suspense resolution.

## 8. Administration workflow
- Role/permission changes are audited and may require maker-checker (bank policy).
- Privileged role grants require stronger auth and approval.
- Access reviews/export supported for audit (`PROPOSED DESIGN`).

## 9. Data model (summary)
- `roles`, `permissions`, `role_permissions`, `user_roles`, `user_permission_overrides` (rare, audited), `designation_catalog`, `employee_designations_history`.

## 10. Open decisions
- Final baseline role templates per bank type (O-014).
- Whether branch managers can assign roles or only request (HO-controlled by default). 

## 11. Employee Search
- **Capability**: Search employee by various criteria.
- **Attributes**: Name, Employee Code, User ID, Email, Mobile No, Branch, Department, Designation, Status.
- **Rules**:
  - HO Admin can search all employees.
  - Branch Manager can search employees in their own branch (read-only view of limited profile). 

## 12. Comprehensive Role Matrix (PROPOSED DESIGN)

The following tables define the **default** permission sets for the core roles. These are seeded during tenant provisioning but can be customized by Head Office (subject to `O-014`).

### 12.1 Legend
- **C**: Create / Initiate
- **R**: Read / View
- **U**: Update / Edit
- **D**: Delete / Deactivate
- **A**: Approve / Authorize
- **X**: Execute / Post (Financial)
- **-**: No Access

### 12.2 Head Office Roles

| Module / Action | HO Super Admin | HO Ops Manager | HO Compliance | HO Risk | HO Auditor |
|---|:---:|:---:|:---:|:---:|:---:|
| **Tenant Config** | C,R,U | R | R | R | R |
| **Branch Mgmt** | C,R,U,D | C,R,U | R | R | R |
| **Employee Mgmt** | C,R,U,D | C,R,U | R | R | R |
| **Role Mgmt** | C,R,U,D | R | R | R | R |
| **Product Config** | C,R,U | C,R,U | R | R | R |
| **Workflows** | C,R,U | C,R,U | R | R | R |
| **KYC (High Risk)** | R | R | A | A | R |
| **Loans (High Value)** | R | R | R | A | R |
| **GL/Finance** | R | R | R | R | R |
| **Audit Logs** | R | R | R | R | R |
| **Reports** | R | R | R | R | R |

### 12.3 Branch Roles

| Module / Action | Branch Manager | Asst. Manager | Teller / Cashier | CSO (Service) | Loan Officer |
|---|:---:|:---:|:---:|:---:|:---:|
| **Branch Ops** | C,R,U,X | C,R,U,X | R,X | R | R |
| **Day Open/Close** | A | X | - | - | - |
| **Cash/Teller** | A (Vault) | A (Vault) | X (Drawer) | - | - |
| **Customer Onboard** | A | A | R | C,R,U | C,R |
| **KYC Verify** | A | A | - | C,R,U | C,R |
| **Account Open** | A | A | - | C,R,U | - |
| **Cash Deposit** | A (Override) | A (Override) | X | - | - |
| **Cash Withdraw** | A (Override) | A (Override) | X | - | - |
| **Fund Transfer** | A (Limit) | A (Limit) | - | C | - |
| **Loan App** | A (Limit) | R | - | C,R | C,R,U |
| **Loan Disburse** | A | - | - | - | C |
| **Reports (Branch)**| R | R | R (Own) | R | R |

### 12.4 Platform Roles

| Module / Action | Platform Super Admin | Platform Ops | Platform Support |
|---|:---:|:---:|:---:|
| **Tenant Provision** | C,R,U | C,R,U | R |
| **Tenant Config** | C,R,U | C,R,U | R |
| **Global Settings** | C,R,U | R | - |
| **Platform Users** | C,R,U,D | R | - |
| **Tenant Data** | - (Break-glass) | - | - (Break-glass) |
| **System Health** | R | R,X | R |

### 12.5 Corporate Customer Roles (CIB)

| Module / Action | Corp Admin | Corp Approver | Corp Initiator | Corp Viewer |
|---|:---:|:---:|:---:|:---:|
| **User Mgmt** | C,R,U,D | R | - | - |
| **Beneficiaries** | A | A | C,R | R |
| **Transfers** | A | A | C,R | R |
| **Bulk Upload** | A | A | C,R | R |
| **View Balance** | R | R | R | R |
| **Downloads** | R | R | R | R |

*Note: "Break-glass" access for Platform Support requires a temporary, audited, tenant-approved ticket workflow (see SECURITY.md).*
