import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { hasPermission } from "@/lib/rbac/permissions";
import { rupeesToPaise } from "@/lib/bank-engine/math";
import { hashSecret, verifySecret } from "@/lib/bank-engine/crypto";
import {
  addBeneficiary,
  addCardOrRequest,
  addOrUpdateProduct,
  applyLoan,
  createBranch,
  createCustomerOnboarding,
  createDispute,
  createEmployee,
  decideApproval,
  getStore,
  openDeposit,
  performCustomerTransfer,
  postDoubleEntryJournal,
  provisionBankTenant,
  requestChequeBook,
  requestDemandDraft,
  reverseJournalEntry,
  transferEmployee,
  updateAccountControl,
} from "@/lib/bank-engine/store";
import { badRequest, forbidden, problem } from "@/lib/http/problem";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { session, permissions } = auth;
  const store = getStore();
  const uid = session.userId ?? session.platformUserId ?? "";

  // STRICT TENANT ISOLATION: Platform Admins NEVER see tenant customer balances or financial data!
  if (session.portal === "PLATFORM") {
    const safeBanks = store.banks.map(({ secretCodeHash: _s, ...rest }) => {
      void _s;
      return rest;
    });
    return NextResponse.json({
      portal: session.portal,
      tenant: null,
      banks: safeBanks,
      bankAdmins: store.bankAdmins,
      auditLogs: store.auditLogs.filter((a) => a.bankId === null || a.action.startsWith("PLATFORM.")),
      notifications: store.notifications.filter((n) => n.userId === uid),
      sessions: store.sessions.filter((s) => s.userId === uid),
      stats: {
        totalBanks: store.banks.length,
        activeBanks: store.banks.filter((b) => b.status === "ACTIVE").length,
        sharedInfra: store.banks.filter((b) => b.infraMode === "SHARED_RLS").length,
        dedicatedInfra: store.banks.filter((b) => b.infraMode === "DEDICATED_POSTGRES").length,
        pendingAdmins: store.bankAdmins.filter((a) => a.status === "INVITED").length,
      },
    });
  }

  const bankId = session.tenantId!;
  const rawBank = store.banks.find((b) => b.id === bankId) ?? null;
  const bank = rawBank
    ? (({ secretCodeHash: _s, ...rest }) => {
        void _s;
        return rest;
      })(rawBank)
    : null;
  const branches = store.branches.filter((b) => b.bankId === bankId);
  const products = store.products.filter((p) => p.bankId === bankId);

  if (session.portal === "CUSTOMER") {
    const customerId = session.customerId ?? "";
    const customer = store.customers.find((c) => c.id === customerId && c.bankId === bankId) ?? null;
    const accounts = store.accounts.filter((a) => a.bankId === bankId && a.customerId === customerId);
    const accNumbers = new Set(accounts.map((a) => a.accountNumber));
    const journals = store.journals.filter(
      (j) => j.bankId === bankId && j.lines.some((l) => l.accountNumber && accNumbers.has(l.accountNumber)),
    );
    return NextResponse.json({
      portal: session.portal,
      tenant: bank,
      branches,
      customer,
      accounts,
      products,
      journals,
      deposits: store.deposits.filter((d) => d.bankId === bankId && d.customerId === customerId),
      loans: store.loans.filter((l) => l.bankId === bankId && l.customerId === customerId),
      cards: store.cards.filter((c) => c.bankId === bankId && c.customerId === customerId),
      chequeBooks: store.chequeBooks.filter((c) => c.bankId === bankId && c.customerId === customerId),
      demandDrafts: store.demandDrafts.filter((d) => d.bankId === bankId && d.customerId === customerId),
      beneficiaries: store.beneficiaries.filter((b) => b.bankId === bankId && b.customerId === customerId),
      upiProfiles: store.upiProfiles.filter((u) => u.bankId === bankId && u.customerId === customerId),
      fastags: store.fastags.filter((f) => f.bankId === bankId && f.customerId === customerId),
      standingInstructions: store.standingInstructions.filter((s) => s.bankId === bankId && s.customerId === customerId),
      corporateBatches: store.corporateBatches.filter((b) => b.bankId === bankId),
      disputes: store.disputes.filter((d) => d.bankId === bankId && d.customerId === customerId),
      notifications: store.notifications.filter((n) => n.bankId === bankId && n.userId === uid),
      sessions: store.sessions.filter((s) => s.userId === uid),
    });
  }

  // BRANCH scope enforces own-branch isolation on customer & operational lists
  const branchScopeId = session.portal === "BRANCH" ? session.branchId ?? null : null;
  const customers = store.customers.filter(
    (c) => c.bankId === bankId && (!branchScopeId || c.homeBranchId === branchScopeId),
  );
  const accounts = store.accounts.filter(
    (a) => a.bankId === bankId && (!branchScopeId || a.homeBranchId === branchScopeId),
  );
  const employees = store.employees.filter(
    (e) => e.bankId === bankId && (!branchScopeId || e.branchId === branchScopeId),
  );

  return NextResponse.json({
    portal: session.portal,
    permissions,
    tenant: bank,
    branches,
    branchScopeId,
    bankAdmins: store.bankAdmins.filter((a) => a.bankId === bankId),
    employees,
    allBankEmployees: store.employees.filter((e) => e.bankId === bankId),
    customers,
    accounts,
    products,
    ledgerAccounts: store.ledgerAccounts.filter((g) => g.bankId === bankId),
    journals: store.journals.filter((j) => j.bankId === bankId && (!branchScopeId || j.branchId === branchScopeId)),
    deposits: store.deposits.filter((d) => d.bankId === bankId),
    loans: store.loans.filter((l) => l.bankId === bankId),
    cards: store.cards.filter((c) => c.bankId === bankId),
    chequeBooks: store.chequeBooks.filter((c) => c.bankId === bankId),
    demandDrafts: store.demandDrafts.filter((d) => d.bankId === bankId),
    workflowRules: store.workflowRules.filter((w) => w.bankId === bankId),
    approvals: store.approvals.filter((a) => a.bankId === bankId && (!branchScopeId || a.branchId === branchScopeId || a.branchId === null)),
    cashTills: store.cashTills.filter((t) => t.bankId === bankId && (!branchScopeId || t.branchId === branchScopeId)),
    disputes: store.disputes.filter((d) => d.bankId === bankId && (!branchScopeId || d.branchId === branchScopeId || d.branchId === null)),
    circulars: store.circulars.filter((c) => c.bankId === bankId),
    fraudAlerts: store.fraudAlerts.filter((f) => f.bankId === bankId),
    auditLogs: store.auditLogs.filter((a) => a.bankId === bankId),
    notifications: store.notifications.filter((n) => n.bankId === bankId),
    sessions: store.sessions.filter((s) => s.userId === uid),
  });
}

const actionSchema = z.object({
  action: z.string().min(1),
  payload: z.record(z.string(), z.unknown()).default({}),
});

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { session, permissions } = auth;
  const body = await request.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return badRequest("Invalid request payload.");

  const { action, payload } = parsed.data;
  const store = getStore();
  const actorId = session.userId ?? session.platformUserId ?? "unknown";
  const actorName = session.displayName;
  const bankId = session.tenantId ?? "";

  try {
    switch (action) {
      /* === PLATFORM ADMIN === */
      case "platform.provisionTenant": {
        if (!hasPermission(permissions, "platform.tenant.provision")) return forbidden();
        const bank = provisionBankTenant({
          code: String(payload.code ?? ""),
          legalName: String(payload.legalName ?? ""),
          displayName: String(payload.displayName ?? ""),
          ifscPrefix: String(payload.ifscPrefix ?? payload.code ?? ""),
          infraMode: payload.infraMode === "DEDICATED_POSTGRES" ? "DEDICATED_POSTGRES" : "SHARED_RLS",
          actorId,
          actorName,
        });
        return NextResponse.json({ bank }, { status: 201 });
      }
      case "platform.toggleTenantStatus": {
        if (!hasPermission(permissions, "platform.tenant.update")) return forbidden();
        const bank = store.banks.find((b) => b.id === String(payload.bankId ?? ""));
        if (!bank) return problem(404, "NOT_FOUND", "Bank not found", "Tenant does not exist.");
        bank.status = String(payload.status ?? "ACTIVE") as typeof bank.status;
        store.auditLogs.unshift({
          id: `aud-${randomUUID().slice(0, 8)}`,
          bankId: null,
          branchId: null,
          actorId,
          actorName,
          action: "PLATFORM.TENANT_STATUS",
          resourceType: "BANK_TENANT",
          resourceId: bank.code,
          outcome: "SUCCESS",
          reason: `Status set to ${bank.status}`,
          requestId: `req-${randomUUID().slice(0, 8)}`,
          timestamp: new Date().toISOString(),
        });
        return NextResponse.json({ bank });
      }
      case "platform.provisionBankAdmin": {
        if (!hasPermission(permissions, "platform.user.manage")) return forbidden();
        const bank = store.banks.find((b) => b.id === String(payload.bankId ?? ""));
        if (!bank) return badRequest("Valid bank tenant is required.");
        const admin = {
          id: `ba-${randomUUID().slice(0, 6)}`,
          bankId: bank.id,
          fullName: String(payload.fullName ?? "").trim(),
          username: String(payload.username ?? "").trim(),
          email: String(payload.email ?? "").trim().toLowerCase(),
          mobile: String(payload.mobile ?? "").trim(),
          designation: String(payload.designation ?? "Chief Technology Officer"),
          roleCode: "BankAdministrator",
          mfaEnabled: Boolean(payload.mfaEnabled ?? true),
          inviteTokenPreview: `INV-${Math.floor(1000 + Math.random() * 8999)}-••••`,
          status: "INVITED" as const,
          createdAt: new Date().toISOString(),
        };
        store.bankAdmins.unshift(admin);
        return NextResponse.json({ admin }, { status: 201 });
      }

      /* === BANK ADMIN === */
      case "bank.updateBranding": {
        if (!hasPermission(permissions, "tenant.product.manage")) return forbidden();
        const bank = store.banks.find((b) => b.id === bankId);
        if (!bank) return badRequest("Bank not found.");
        if (payload.displayName) bank.displayName = String(payload.displayName).trim();
        if (payload.brandColor) bank.brandColor = String(payload.brandColor).trim();
        if (payload.logoText) bank.logoText = String(payload.logoText).trim().toUpperCase().slice(0, 4);
        if (payload.contactPhone) bank.contactPhone = String(payload.contactPhone).trim();
        const { secretCodeHash: _s, ...safeBank } = bank;
        void _s;
        return NextResponse.json({ bank: safeBank });
      }
      case "bank.rotateSecretCode": {
        if (!hasPermission(permissions, "tenant.product.manage")) return forbidden();
        const bank = store.banks.find((b) => b.id === bankId);
        if (!bank) return badRequest("Bank not found.");
        const current = String(payload.currentSecretCode ?? "").trim();
        const next = String(payload.newSecretCode ?? "").trim();
        if (next.length < 4) return badRequest("New bank secret code must be at least 4 characters.");
        if (bank.secretCodeHash && !verifySecret(current, bank.secretCodeHash)) {
          return problem(403, "INVALID_SECRET_CODE", "Incorrect current secret code", "Enter the current bank secret code to rotate it.");
        }
        bank.secretCodeHash = hashSecret(next);
        return NextResponse.json({ ok: true });
      }
      case "bank.updateNumbering": {
        if (!hasPermission(permissions, "tenant.product.manage")) return forbidden();
        const bank = store.banks.find((b) => b.id === bankId);
        if (!bank) return badRequest("Bank not found.");
        bank.numberingFormat = {
          version: bank.numberingFormat.version + 1,
          branchPrefixDigits: Math.min(5, Math.max(2, Number(payload.branchPrefixDigits ?? 3))),
          productCodeDigits: Math.min(4, Math.max(2, Number(payload.productCodeDigits ?? 2))),
          internalPrefix: String(payload.internalPrefix ?? "00").replace(/\D/g, "").slice(0, 4),
          sequenceDigits: Math.min(10, Math.max(4, Number(payload.sequenceDigits ?? 6))),
          updatedAt: new Date().toISOString(),
          updatedBy: actorName,
        };
        return NextResponse.json({ bank });
      }
      case "bank.saveProduct": {
        if (!hasPermission(permissions, "tenant.product.manage")) return forbidden();
        const prod = addOrUpdateProduct({
          bankId,
          code: String(payload.code ?? ""),
          name: String(payload.name ?? ""),
          category: String(payload.category ?? "DEPOSIT") as "DEPOSIT" | "LENDING" | "CARD" | "OTHER",
          productTypeCode: String(payload.productTypeCode ?? "01"),
          interestRateBps: Math.round(Number(payload.ratePercent ?? 0) * 100),
          minBalancePaise: rupeesToPaise(String(payload.minBalance ?? "0")),
          feePaise: rupeesToPaise(String(payload.fee ?? "0")),
          status: String(payload.status ?? "ACTIVE") as "ACTIVE" | "DRAFT" | "RETIRED",
          actorId,
          actorName,
        });
        return NextResponse.json({ product: prod });
      }
      case "bank.updateWorkflowRule": {
        if (!hasPermission(permissions, "tenant.workflow.manage")) return forbidden();
        const rule = store.workflowRules.find((w) => w.id === String(payload.id ?? "") && w.bankId === bankId);
        if (!rule) return badRequest("Rule not found.");
        if (payload.levelsRequired !== undefined) rule.levelsRequired = Math.max(1, Math.min(4, Number(payload.levelsRequired)));
        if (payload.slaHours !== undefined) rule.slaHours = Math.max(1, Number(payload.slaHours));
        if (payload.enabled !== undefined) rule.enabled = Boolean(payload.enabled);
        return NextResponse.json({ rule });
      }

      /* === HEAD OFFICE === */
      case "ho.createBranch": {
        if (!hasPermission(permissions, "tenant.branch.create")) return forbidden();
        const branch = createBranch({
          bankId,
          branchCode: String(payload.branchCode ?? ""),
          prefix: String(payload.prefix ?? ""),
          ifsc: String(payload.ifsc ?? ""),
          micr: String(payload.micr ?? ""),
          name: String(payload.name ?? ""),
          address: String(payload.address ?? ""),
          city: String(payload.city ?? ""),
          district: String(payload.district ?? ""),
          state: String(payload.state ?? ""),
          pinCode: String(payload.pinCode ?? ""),
          managerName: String(payload.managerName ?? ""),
          contactPhone: String(payload.contactPhone ?? ""),
          actorId,
          actorName,
        });
        return NextResponse.json({ branch }, { status: 201 });
      }
      case "ho.createEmployee": {
        if (!hasPermission(permissions, "tenant.employee.create")) return forbidden();
        const emp = createEmployee({
          bankId,
          employeeNo: String(payload.employeeNo ?? ""),
          fullName: String(payload.fullName ?? ""),
          email: String(payload.email ?? ""),
          mobile: String(payload.mobile ?? ""),
          department: String(payload.department ?? ""),
          designation: String(payload.designation ?? ""),
          roleCode: String(payload.roleCode ?? "Teller"),
          branchId: String(payload.branchId ?? ""),
          password: payload.password ? String(payload.password) : undefined,
          actorId,
          actorName,
        });
        return NextResponse.json({ employee: emp }, { status: 201 });
      }
      case "ho.transferEmployee": {
        if (!hasPermission(permissions, "tenant.employee.transfer")) return forbidden();
        const emp = transferEmployee({
          bankId,
          employeeId: String(payload.employeeId ?? ""),
          toBranchId: String(payload.toBranchId ?? ""),
          reason: String(payload.reason ?? "Administrative transfer"),
          actorId,
          actorName,
        });
        return NextResponse.json({ employee: emp });
      }
      case "ho.reverseJournal": {
        if (!hasPermission(permissions, "tenant.transaction.reverse")) return forbidden();
        const rev = reverseJournalEntry({
          bankId,
          journalId: String(payload.journalId ?? ""),
          actorId,
          actorName,
          reason: String(payload.reason ?? "Authorized compensating reversal"),
        });
        return NextResponse.json({ journal: rev });
      }
      case "ho.publishCircular": {
        if (!hasPermission(permissions, "audit.read")) return forbidden();
        const circular = {
          id: `cir-${randomUUID().slice(0, 6)}`,
          bankId,
          code: `CIR/${new Date().getFullYear()}/${store.circulars.length + 10}`,
          title: String(payload.title ?? "").trim(),
          category: String(payload.category ?? "COMPLIANCE") as "COMPLIANCE" | "OPERATIONS" | "IT_SECURITY" | "TREASURY",
          publishedAt: new Date().toISOString(),
        };
        store.circulars.unshift(circular);
        return NextResponse.json({ circular }, { status: 201 });
      }
      case "ho.reviewAlert": {
        if (!hasPermission(permissions, "audit.read")) return forbidden();
        const alert = store.fraudAlerts.find((a) => a.id === String(payload.id ?? "") && a.bankId === bankId);
        if (!alert) return badRequest("Alert not found.");
        alert.status = String(payload.status ?? "REVIEWED") as typeof alert.status;
        return NextResponse.json({ alert });
      }

      /* === APPROVALS (MAKER-CHECKER) === */
      case "approval.decide": {
        if (
          !hasPermission(permissions, "tenant.account.approve") &&
          !hasPermission(permissions, "tenant.transaction.approve")
        ) {
          return forbidden();
        }
        const decision = payload.decision === "REJECTED" ? "REJECTED" : "APPROVED";
        const req = decideApproval({
          bankId,
          approvalId: String(payload.approvalId ?? ""),
          decision,
          comment: String(payload.comment ?? ""),
          actorId,
          actorName,
        });
        return NextResponse.json({ approval: req });
      }

      /* === BRANCH === */
      case "branch.onboardCustomer": {
        if (!hasPermission(permissions, "tenant.customer.create")) return forbidden();
        const result = createCustomerOnboarding({
          bankId,
          branchId: session.branchId ?? String(payload.branchId ?? ""),
          fullName: String(payload.fullName ?? ""),
          customerType: String(payload.customerType ?? "INDIVIDUAL") as "INDIVIDUAL",
          dob: String(payload.dob ?? "1990-01-01"),
          gender: String(payload.gender ?? "Not specified"),
          mobile: String(payload.mobile ?? ""),
          email: String(payload.email ?? ""),
          address: String(payload.address ?? ""),
          occupation: String(payload.occupation ?? ""),
          panNumber: String(payload.panNumber ?? ""),
          nomineeName: String(payload.nomineeName ?? ""),
          nomineeRelation: String(payload.nomineeRelation ?? ""),
          productId: String(payload.productId ?? ""),
          password: payload.password ? String(payload.password) : undefined,
          actorId,
          actorName,
        });
        return NextResponse.json(result, { status: 201 });
      }
      case "branch.toggleDay": {
        if (!hasPermission(permissions, "tenant.cash.manage")) return forbidden();
        const targetBranchId = session.branchId ?? String(payload.branchId ?? "");
        const branch = store.branches.find((b) => b.id === targetBranchId && b.bankId === bankId);
        if (!branch) return badRequest("Branch not found.");
        branch.dayStatus = branch.dayStatus === "OPEN" ? "CLOSED" : "OPEN";
        branch.dayOpenedAt = branch.dayStatus === "OPEN" ? new Date().toISOString() : null;
        return NextResponse.json({ branch });
      }
      case "branch.cashTransaction": {
        if (!hasPermission(permissions, "tenant.transaction.create")) return forbidden();
        const account = store.accounts.find(
          (a) => a.bankId === bankId && a.accountNumber === String(payload.accountNumber ?? "").trim(),
        );
        if (!account) return badRequest("Account number not found in this bank.");
        const branch = store.branches.find((b) => b.id === (session.branchId ?? account.homeBranchId) && b.bankId === bankId);
        if (branch && branch.dayStatus === "CLOSED") return badRequest("Branch day is CLOSED. Open branch day before posting cash.");
        const amountPaise = rupeesToPaise(String(payload.amount ?? "0"));
        if (amountPaise <= 0) return badRequest("Amount must be greater than zero.");
        const kind = payload.kind === "WITHDRAWAL" ? "WITHDRAWAL" : "DEPOSIT";
        if (kind === "WITHDRAWAL") {
          const available = account.ledgerBalancePaise - account.holdBalancePaise - account.lienBalancePaise;
          if (amountPaise > available) return badRequest("Insufficient available balance.");
        }
        const journal = postDoubleEntryJournal({
          bankId,
          branchId: branch?.id ?? account.homeBranchId,
          idempotencyKey: String(payload.idempotencyKey ?? randomUUID()),
          channel: "BRANCH",
          narration: `Branch Cash ${kind === "DEPOSIT" ? "Deposit" : "Withdrawal"} — ${account.accountNumber}`,
          postedBy: actorName,
          lines:
            kind === "DEPOSIT"
              ? [
                  { ledgerAccountCode: "1001", debitPaise: amountPaise, creditPaise: 0 },
                  { ledgerAccountCode: "2001", accountId: account.id, accountNumber: account.accountNumber, debitPaise: 0, creditPaise: amountPaise },
                ]
              : [
                  { ledgerAccountCode: "2001", accountId: account.id, accountNumber: account.accountNumber, debitPaise: amountPaise, creditPaise: 0 },
                  { ledgerAccountCode: "1001", debitPaise: 0, creditPaise: amountPaise },
                ],
        });
        const till = store.cashTills.find((t) => t.bankId === bankId && t.branchId === (branch?.id ?? account.homeBranchId));
        if (till) {
          if (kind === "DEPOSIT") till.receiptsPaise += amountPaise;
          else till.paymentsPaise += amountPaise;
          till.closingBalancePaise = till.openingBalancePaise + till.receiptsPaise - till.paymentsPaise;
          till.updatedAt = new Date().toISOString();
        }
        return NextResponse.json({ journal, account });
      }
      case "branch.updateDenominations": {
        if (!hasPermission(permissions, "tenant.cash.manage")) return forbidden();
        const till = store.cashTills.find((t) => t.id === String(payload.tillId ?? "") && t.bankId === bankId);
        if (!till) return badRequest("Till not found.");
        const denoms = (payload.denominations ?? {}) as Record<string, number>;
        till.denominations = denoms;
        const physicalPaise = Object.entries(denoms).reduce(
          (sum, [note, count]) => sum + Number(note) * Number(count) * 100,
          0,
        );
        till.shortageExcessPaise = physicalPaise - till.closingBalancePaise;
        till.status = "RECONCILED";
        till.updatedAt = new Date().toISOString();
        return NextResponse.json({ till });
      }
      case "branch.accountControl": {
        if (!hasPermission(permissions, "tenant.account.freeze")) return forbidden();
        const acc = updateAccountControl({
          bankId,
          accountId: String(payload.accountId ?? ""),
          freezeMode: payload.freezeMode as "NONE" | "DEBIT_FREEZE" | "CREDIT_FREEZE" | "FULL_FREEZE" | undefined,
          lienDeltaPaise: payload.lienDelta ? rupeesToPaise(String(payload.lienDelta)) : undefined,
          status: payload.status as "ACTIVE" | "DORMANT" | "CLOSED" | undefined,
          actorId,
          actorName,
          reason: String(payload.reason ?? "Branch servicing control update"),
        });
        return NextResponse.json({ account: acc });
      }
      case "branch.issueChequeBook": {
        if (!hasPermission(permissions, "tenant.account.create")) return forbidden();
        const cb = store.chequeBooks.find((c) => c.id === String(payload.id ?? "") && c.bankId === bankId);
        if (!cb) return badRequest("Cheque book request not found.");
        cb.status = String(payload.status ?? "ISSUED") as typeof cb.status;
        return NextResponse.json({ chequeBook: cb });
      }
      case "branch.updateDispute": {
        if (!hasPermission(permissions, "tenant.customer.update")) return forbidden();
        const d = store.disputes.find((x) => x.id === String(payload.id ?? "") && x.bankId === bankId);
        if (!d) return badRequest("Dispute not found.");
        d.status = String(payload.status ?? "RESOLVED") as typeof d.status;
        d.resolutionNote = String(payload.resolutionNote ?? "Resolved by branch.");
        return NextResponse.json({ dispute: d });
      }

      /* === CUSTOMER === */
      case "customer.transfer": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const journal = performCustomerTransfer({
          bankId,
          customerId: session.customerId,
          fromAccountId: String(payload.fromAccountId ?? ""),
          toLabel: String(payload.toLabel ?? "Beneficiary"),
          toAccountNumber: payload.toAccountNumber ? String(payload.toAccountNumber) : undefined,
          amountPaise: rupeesToPaise(String(payload.amount ?? "0")),
          rail: String(payload.rail ?? "INTERNAL") as "INTERNAL" | "NEFT_SANDBOX" | "RTGS_SANDBOX" | "IMPS_SANDBOX" | "UPI_SANDBOX",
          narration: String(payload.narration ?? "Digital banking transfer"),
          idempotencyKey: String(payload.idempotencyKey ?? randomUUID()),
          actorName,
        });
        return NextResponse.json({ journal });
      }
      case "customer.addBeneficiary": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const ben = addBeneficiary({
          bankId,
          customerId: session.customerId,
          name: String(payload.name ?? ""),
          accountNumber: String(payload.accountNumber ?? ""),
          ifsc: String(payload.ifsc ?? ""),
          bankName: String(payload.bankName ?? ""),
          dailyLimitPaise: rupeesToPaise(String(payload.dailyLimit ?? "100000")),
        });
        return NextResponse.json({ beneficiary: ben }, { status: 201 });
      }
      case "customer.deleteBeneficiary": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        store.beneficiaries = store.beneficiaries.filter(
          (b) => !(b.id === String(payload.id ?? "") && b.bankId === bankId && b.customerId === session.customerId),
        );
        return NextResponse.json({ ok: true });
      }
      case "customer.toggleUpi": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const upi = store.upiProfiles.find((u) => u.bankId === bankId && u.customerId === session.customerId);
        if (!upi) return badRequest("UPI profile not found.");
        if (payload.enabled !== undefined) upi.enabled = Boolean(payload.enabled);
        if (payload.dailyLimit !== undefined) upi.dailyLimitPaise = rupeesToPaise(String(payload.dailyLimit));
        return NextResponse.json({ upi });
      }
      case "customer.rechargeFastag": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const tag = store.fastags.find((f) => f.id === String(payload.id ?? "") && f.bankId === bankId && f.customerId === session.customerId);
        if (!tag) return badRequest("FASTag not found.");
        const amtPaise = rupeesToPaise(String(payload.amount ?? "0"));
        performCustomerTransfer({
          bankId,
          customerId: session.customerId,
          fromAccountId: tag.linkedAccountId,
          toLabel: `FASTag ${tag.vehicleNumber} (Sandbox)`,
          amountPaise: amtPaise,
          rail: "UPI_SANDBOX",
          narration: "FASTag wallet recharge (Sandbox adapter)",
          idempotencyKey: `ft-${randomUUID()}`,
          actorName,
        });
        tag.balancePaise += amtPaise;
        tag.transactions.unshift({
          id: `ftx-${randomUUID().slice(0, 6)}`,
          tollPlaza: "Sandbox Recharge Credit",
          amountPaise: amtPaise,
          at: new Date().toISOString(),
        });
        return NextResponse.json({ fastag: tag });
      }
      case "customer.toggleFastag": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const tag = store.fastags.find((f) => f.id === String(payload.id ?? "") && f.bankId === bankId && f.customerId === session.customerId);
        if (!tag) return badRequest("FASTag not found.");
        if (payload.autoRecharge !== undefined) tag.autoRecharge = Boolean(payload.autoRecharge);
        if (payload.status) tag.status = String(payload.status) as typeof tag.status;
        return NextResponse.json({ fastag: tag });
      }
      case "customer.openDeposit": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const dep = openDeposit({
          bankId,
          customerId: session.customerId,
          accountId: String(payload.accountId ?? ""),
          type: payload.type === "RD" ? "RD" : "FD",
          amountPaise: rupeesToPaise(String(payload.amount ?? "0")),
          tenureMonths: Math.max(3, Math.min(120, Number(payload.tenureMonths ?? 12))),
          payoutMode: payload.payoutMode === "NON_CUMULATIVE" ? "NON_CUMULATIVE" : "CUMULATIVE",
          autoRenew: Boolean(payload.autoRenew ?? true),
          nomineeName: String(payload.nomineeName ?? ""),
          actorName,
        });
        return NextResponse.json({ deposit: dep }, { status: 201 });
      }
      case "customer.applyLoan": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const loan = applyLoan({
          bankId,
          customerId: session.customerId,
          linkedAccountId: String(payload.linkedAccountId ?? ""),
          productName: String(payload.productName ?? "Personal Loan"),
          principalPaise: rupeesToPaise(String(payload.amount ?? "0")),
          tenureMonths: Math.max(6, Math.min(360, Number(payload.tenureMonths ?? 36))),
          interestRateBps: Math.round(Number(payload.ratePercent ?? 10.5) * 100),
          collateral: String(payload.collateral ?? ""),
          guarantor: String(payload.guarantor ?? ""),
          actorId,
          actorName,
        });
        return NextResponse.json({ loan }, { status: 201 });
      }
      case "customer.updateCard": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const card = store.cards.find((c) => c.id === String(payload.cardId ?? "") && c.bankId === bankId && c.customerId === session.customerId);
        if (!card) return badRequest("Card not found.");
        if (payload.status) card.status = String(payload.status) as typeof card.status;
        if (payload.onlineEnabled !== undefined) card.onlineEnabled = Boolean(payload.onlineEnabled);
        if (payload.internationalEnabled !== undefined) card.internationalEnabled = Boolean(payload.internationalEnabled);
        if (payload.dailyLimit !== undefined) card.dailyLimitPaise = rupeesToPaise(String(payload.dailyLimit));
        if (payload.greenPin) card.greenPinRequestedAt = new Date().toISOString();
        return NextResponse.json({ card });
      }
      case "customer.requestCard": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const card = addCardOrRequest({
          bankId,
          customerId: session.customerId,
          accountId: String(payload.accountId ?? ""),
          type: String(payload.type ?? "DEBIT") as "DEBIT",
          holderName: actorName,
          network: String(payload.network ?? "RuPay") as "RuPay",
        });
        return NextResponse.json({ card }, { status: 201 });
      }
      case "customer.requestChequeBook": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const acc = store.accounts.find((a) => a.id === String(payload.accountId ?? "") && a.bankId === bankId && a.customerId === session.customerId);
        if (!acc) return badRequest("Account not found.");
        const cb = requestChequeBook({ bankId, customerId: session.customerId, accountId: acc.id, branchId: acc.homeBranchId });
        return NextResponse.json({ chequeBook: cb }, { status: 201 });
      }
      case "customer.stopCheque": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const cb = store.chequeBooks.find((c) => c.id === String(payload.chequeBookId ?? "") && c.bankId === bankId && c.customerId === session.customerId);
        if (!cb) return badRequest("Cheque book not found.");
        cb.stoppedSerials.push({
          serial: Number(payload.serial),
          reason: String(payload.reason ?? "Customer stop payment"),
          at: new Date().toISOString(),
        });
        return NextResponse.json({ chequeBook: cb });
      }
      case "customer.requestDemandDraft": {
        if (session.portal !== "CUSTOMER" || !session.customerId) return forbidden();
        const acc = store.accounts.find((a) => a.id === String(payload.accountId ?? "") && a.bankId === bankId && a.customerId === session.customerId);
        if (!acc) return badRequest("Account not found.");
        const dd = requestDemandDraft({
          bankId,
          customerId: session.customerId,
          accountId: acc.id,
          draftType: payload.draftType === "PAY_ORDER" ? "PAY_ORDER" : "DEMAND_DRAFT",
          beneficiaryName: String(payload.beneficiaryName ?? ""),
          amountPaise: rupeesToPaise(String(payload.amount ?? "0")),
          payableLocation: String(payload.payableLocation ?? "Mumbai"),
          issuingBranchId: acc.homeBranchId,
        });
        return NextResponse.json({ demandDraft: dd }, { status: 201 });
      }
      case "customer.raiseDispute": {
        if (!hasPermission(permissions, "portal.customer.access")) return forbidden();
        const d = createDispute({
          bankId,
          customerId: session.customerId ?? null,
          branchId: session.branchId ?? "br-syntha-056",
          category: String(payload.category ?? "COMPLAINT") as "COMPLAINT",
          subject: String(payload.subject ?? ""),
          description: String(payload.description ?? ""),
        });
        return NextResponse.json({ dispute: d }, { status: 201 });
      }
      case "customer.createCorporateBatch": {
        if (!hasPermission(permissions, "tenant.transaction.create")) return forbidden();
        const batch = {
          id: `cb-${randomUUID().slice(0, 6)}`,
          bankId,
          customerId: session.customerId ?? "cust-2",
          batchNo: `BATCH-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
          purpose: payload.purpose === "VENDOR_PAYMENT" ? ("VENDOR_PAYMENT" as const) : ("BULK_SALARY" as const),
          totalItems: Math.max(1, Number(payload.totalItems ?? 1)),
          totalAmountPaise: rupeesToPaise(String(payload.totalAmount ?? "0")),
          approvalsReceived: 1,
          approvalsRequired: 2,
          status: "PENDING_APPROVAL" as const,
          createdAt: new Date().toISOString(),
        };
        store.corporateBatches.unshift(batch);
        return NextResponse.json({ batch }, { status: 201 });
      }
      case "notifications.markRead": {
        for (const n of store.notifications) {
          if (n.userId === actorId) n.read = true;
        }
        return NextResponse.json({ ok: true });
      }
      default:
        return badRequest(`Unknown banking action: ${action}`);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Operation failed.";
    if (msg.includes("SELF_APPROVAL_DENIED")) {
      return problem(403, "SELF_APPROVAL_DENIED", "Maker-checker violation", msg);
    }
    return badRequest(msg);
  }
}
