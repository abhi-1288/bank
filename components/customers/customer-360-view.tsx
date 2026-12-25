"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileText,
  FileUp,
  Headphones,
  Landmark,
  Link2,
  PenTool,
  Plus,
  RefreshCw,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import MuiAlert from "@mui/material/Alert";
import MuiButton from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import { Card, CardBody } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import type { PortalErrorInfo } from "@/components/banking/portal-data-hook";
import { OpenAccountDialog } from "@/components/customers/open-account-dialog";
import type { BranchOption, Customer360Data } from "@/components/customers/types";
import { apiFetch } from "@/lib/http/client";
import { formatDateTime, formatINR, formatRateBps, formatShortDate } from "@/lib/format";

const SERVICE_CATEGORIES = [
  { value: "KYC_UPDATE", label: "KYC Update" },
  { value: "ADDRESS_CHANGE", label: "Address Change" },
  { value: "NOMINEE_UPDATE", label: "Nominee Update" },
  { value: "CHEQUE_BOOK", label: "Cheque Book" },
  { value: "CARD_REQUEST", label: "Card Request" },
  { value: "STATEMENT_REQUEST", label: "Statement Request" },
  { value: "PASSBOOK", label: "Passbook" },
  { value: "ACCOUNT_CLOSURE", label: "Account Closure" },
  { value: "GENERAL_INQUIRY", label: "General Inquiry" },
] as const;

export function Customer360View({
  customerId,
  mode = "BRANCH",
  permissions = [],
  branches = [],
  initialData,
  backHref,
  onMutated,
}: {
  customerId: string;
  mode?: "BRANCH" | "BANK_ADMIN";
  permissions?: string[];
  branches?: BranchOption[];
  initialData?: Customer360Data | null;
  backHref?: string;
  onMutated?: () => void;
}) {
  const canOpenAccount = permissions.includes("tenant.account.create");
  const canUpdateCustomer = permissions.includes("tenant.customer.update") || permissions.includes("tenant.customer.create");
  const canVerifyKyc = permissions.includes("tenant.customer.verify");
  const canCreateServiceReq = canUpdateCustomer || permissions.includes("portal.branch.access");

  const [data, setData] = useState<Customer360Data | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<PortalErrorInfo | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState(0);

  const [openAcct, setOpenAcct] = useState(false);

  // Document upload dialog
  const [docOpen, setDocOpen] = useState(false);
  const [docType, setDocType] = useState("AADHAAR_MASKED");
  const [docRef, setDocRef] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docSaving, setDocSaving] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  // KYC submission
  const [kycSubmitting, setKycSubmitting] = useState(false);

  // Service request dialog
  const [srOpen, setSrOpen] = useState(false);
  const [srCategory, setSrCategory] = useState<string>("GENERAL_INQUIRY");
  const [srPriority, setSrPriority] = useState<string>("NORMAL");
  const [srAccountId, setSrAccountId] = useState("");
  const [srSubject, setSrSubject] = useState("");
  const [srDescription, setSrDescription] = useState("");
  const [srSaving, setSrSaving] = useState(false);
  const [srError, setSrError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const endpoint =
        mode === "BRANCH"
          ? `/api/branch/customers/${customerId}`
          : `/api/v1/bank-admin/customers/${customerId}`;
      const res = await apiFetch<Customer360Data>(endpoint);
      setData(res);
    } catch (err) {
      const e = err as { status?: number; code?: string; message?: string };
      setError({
        status: e.status ?? 500,
        code: e.code ?? "FETCH_ERROR",
        message: e.message ?? "Unable to load Customer 360 profile.",
        kind: e.status === 401 || e.status === 403 ? "permission" : e.status === 503 ? "unavailable" : e.status === 0 ? "network" : "error",
      });
    } finally {
      setLoading(false);
    }
  }, [customerId, mode]);

  useEffect(() => {
    if (!initialData) {
      queueMicrotask(() => {
        void load();
      });
    }
  }, [initialData, load]);

  const handleSubmitKyc = async () => {
    setNotice(null);
    setKycSubmitting(true);
    try {
      await apiFetch(`/api/branch/customers/${customerId}/kyc`, {
        method: "POST",
        body: JSON.stringify({ note: "Submitted from Customer 360 for checker verification." }),
      });
      setNotice("KYC verification request submitted for maker-checker approval.");
      await load();
      onMutated?.();
    } catch (err) {
      setNotice(null);
      const e = err as { status?: number; code?: string; message?: string };
      setError({
        status: e.status ?? 500,
        code: e.code ?? "KYC_SUBMIT_FAILED",
        message: e.message ?? "Unable to submit KYC for verification.",
        kind: e.status === 401 || e.status === 403 ? "permission" : e.status === 503 ? "unavailable" : e.status === 0 ? "network" : "error",
      });
    } finally {
      setKycSubmitting(false);
    }
  };

  const handleUploadDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!docFile) {
      setDocError("Select a file to upload.");
      return;
    }
    setDocError(null);
    setDocSaving(true);
    try {
      const fd = new FormData();
      fd.append("documentType", docType);
      if (docRef.trim()) fd.append("documentRef", docRef.trim());
      fd.append("file", docFile);
      const res = await fetch(`/api/branch/customers/${customerId}/documents`, {
        method: "POST",
        body: fd,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.detail || `Upload failed (HTTP ${res.status})`);
      }
      setDocOpen(false);
      setDocFile(null);
      setDocRef("");
      setNotice("Document validated and stored privately in PostgreSQL.");
      await load();
      onMutated?.();
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Unable to upload document.");
    } finally {
      setDocSaving(false);
    }
  };

  const handleCreateServiceRequest = async (e: FormEvent) => {
    e.preventDefault();
    setSrError(null);
    setSrSaving(true);
    try {
      await apiFetch("/api/v1/branch/service-requests", {
        method: "POST",
        body: JSON.stringify({
          customerId,
          accountId: srAccountId || undefined,
          category: srCategory,
          priority: srPriority,
          subject: srSubject.trim(),
          description: srDescription.trim(),
        }),
      });
      setSrOpen(false);
      setSrSubject("");
      setSrDescription("");
      setSrAccountId("");
      setNotice("Service request logged and linked to this customer.");
      await load();
      onMutated?.();
    } catch (err) {
      setSrError(err instanceof Error ? err.message : "Unable to create service request.");
    } finally {
      setSrSaving(false);
    }
  };

  if (loading && !data) return <PortalLoadingSkeleton cards={4} rows={6} />;
  if (error && !data) return <PortalErrorState error={error} onRetry={() => void load()} />;
  if (!data) {
    return (
      <PortalEmptyState
        title="Customer not found"
        description="The requested customer profile could not be loaded or is outside your branch scope."
      />
    );
  }

  const c = data.customer;
  const kycApproved = c.status === "ACTIVE" || c.kycStatus === "VERIFIED";
  const totalDepositsPaise = data.accounts.reduce((sum, a) => sum + Number(a.ledgerBalancePaise ?? 0), 0);
  const photoUrl = c.photoDocumentId ? `/api/branch/customers/${c.id}/documents/${c.photoDocumentId}` : null;
  const sigUrl = c.signatureDocumentId ? `/api/branch/customers/${c.id}/documents/${c.signatureDocumentId}` : null;

  return (
    <div className="space-y-5">
      {notice ? (
        <MuiAlert severity="success" onClose={() => setNotice(null)} sx={{ borderRadius: 2 }}>
          {notice}
        </MuiAlert>
      ) : null}
      {error ? (
        <MuiAlert severity="error" onClose={() => setError(null)} sx={{ borderRadius: 2 }}>
          {error.message}
        </MuiAlert>
      ) : null}

      {/* Header banner */}
      <Card>
        <CardBody>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              {backHref ? (
                <Link
                  href={backHref}
                  className="inline-flex size-9 items-center justify-center rounded-xl border border-line bg-surface text-ink hover:bg-surface2"
                  aria-label="Back to customer directory"
                >
                  <ArrowLeft className="size-4" />
                </Link>
              ) : null}
              <div className="relative size-16 overflow-hidden rounded-2xl border border-line bg-surface2">
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoUrl} alt={`${c.fullName} photograph`} className="size-full object-cover" />
                ) : (
                  <div className="grid size-full place-items-center text-muted">
                    <User className="size-7" />
                  </div>
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-ink">{c.fullName}</h2>
                  <StatusBadge status={c.status} />
                  <StatusBadge status={c.kycStatus} />
                </div>
                <p className="mt-0.5 font-mono text-xs text-muted">
                  CIF {c.customerNo} · {c.customerType} · Risk {c.riskClass}
                  {c.signatureSerialNo ? ` · Sig ${c.signatureSerialNo}` : ""}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {c.branchName ? `${c.branchName} (${c.branchIfsc ?? c.branchCode ?? "—"})` : "Branch unassigned"}
                  {c.email ? ` · ${c.email}` : ""}
                  {c.mobile ? ` · ${c.mobile}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
                <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
              </Button>
              {canUpdateCustomer ? (
                <Button size="sm" variant="secondary" onClick={() => setDocOpen(true)}>
                  <FileUp className="size-3.5" /> Upload doc
                </Button>
              ) : null}
              {canUpdateCustomer && !kycApproved && c.kycStatus !== "SUBMITTED" ? (
                <Button size="sm" variant="secondary" onClick={() => void handleSubmitKyc()} disabled={kycSubmitting}>
                  <ShieldCheck className="size-3.5" /> {kycSubmitting ? "Submitting…" : "Submit KYC"}
                </Button>
              ) : null}
              {canVerifyKyc && mode === "BRANCH" && !kycApproved ? (
                <Link
                  href="/branch/kyc"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-500/15 dark:text-amber-300"
                >
                  <CheckCircle2 className="size-3.5" /> Verify in KYC Queue
                </Link>
              ) : null}
              {canOpenAccount ? (
                <Button size="sm" onClick={() => setOpenAcct(true)}>
                  <Plus className="size-3.5" /> Open account
                </Button>
              ) : null}
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Linked accounts" value={String(data.accounts.length)} hint="Single customer identity" />
            <Kpi label="Total deposit balance" value={formatINR(totalDepositsPaise)} mono />
            <Kpi label="FD / RD & Loans" value={`${data.deposits.length} deposits · ${data.loans.length} loans`} />
            <Kpi label="Open requests & approvals" value={`${data.serviceRequests.filter((s) => s.status === "OPEN" || s.status === "IN_PROGRESS").length} SR · ${data.approvals.filter((a) => a.status === "PENDING").length} pending`} />
          </div>
        </CardBody>
      </Card>

      {/* Tabs */}
      <Card>
        <div className="border-b border-line px-4">
          <Tabs
            value={tab}
            onChange={(_, v: number) => setTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ minHeight: 44, "& .MuiTab-root": { minHeight: 44, textTransform: "none", fontSize: 13, fontWeight: 600 } }}
          >
            <Tab label="Profile & KYC" />
            <Tab label={`Accounts (${data.accounts.length})`} />
            <Tab label={`Deposits & Loans (${data.deposits.length + data.loans.length})`} />
            <Tab label={`Cards & Cheques (${data.cards.length + data.chequeBooks.length})`} />
            <Tab label={`Transactions (${data.transactions.length})`} />
            <Tab label={`Documents (${data.documents.length})`} />
            <Tab label={`Service Requests (${data.serviceRequests.length})`} />
            <Tab label={`Approvals & Audit (${data.approvals.length + data.activity.length})`} />
          </Tabs>
        </div>

        <CardBody>
          {tab === 0 ? (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Customer ID (CIF)" value={c.customerNo} mono />
                <Field label="Signature Serial No" value={c.signatureSerialNo ?? "Not generated"} mono />
                <Field label="PAN (Masked)" value={c.panMasked ?? "Not provided"} mono />
                <Field label="Risk Classification" value={c.riskClass} />
                <Field label="Date of Birth" value={c.dob ? formatShortDate(c.dob) : "—"} />
                <Field label="Gender" value={c.gender ?? "—"} />
                <Field label="Nationality" value={c.nationality ?? "Indian"} />
                <Field label="Category" value={c.category ?? "General"} />
                <Field label="Occupation" value={c.occupation ?? "—"} />
                <Field label="Annual Income" value={c.annualIncomePaise ? formatINR(c.annualIncomePaise) : "—"} mono />
                <Field label="KYC Submitted" value={c.kycSubmittedAt ? formatDateTime(c.kycSubmittedAt) : "Not submitted"} />
                <Field label="KYC Verified" value={c.kycVerifiedAt ? formatDateTime(c.kycVerifiedAt) : "Pending"} />
                <Field label="Email" value={c.email ?? "—"} />
                <Field label="Mobile" value={c.mobile ?? "—"} />
                <Field label="Login Credentials" value={c.hasCredentials ? `Configured (${c.userStatus ?? "ACTIVE"})` : "Not configured"} />
                <Field label="Onboarded" value={c.createdAt ? formatShortDate(c.createdAt) : "—"} />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-line p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Addresses & Nominee</h4>
                  <div className="mt-3 space-y-2 text-xs">
                    <p>
                      <span className="font-semibold text-ink">Residential:</span>{" "}
                      <span className="text-muted">
                        {[c.residentialAddress, c.city, c.district, c.state, c.pinCode].filter(Boolean).join(", ") || "—"}
                      </span>
                    </p>
                    <p>
                      <span className="font-semibold text-ink">Permanent:</span>{" "}
                      <span className="text-muted">{c.permanentAddress || c.residentialAddress || "—"}</span>
                    </p>
                    <p className="border-t border-line/60 pt-2">
                      <span className="font-semibold text-ink">Nominee:</span>{" "}
                      <span className="text-muted">
                        {c.nomineeName
                          ? `${c.nomineeName} (${c.nomineeRelation ?? "Relation unspecified"})${c.nomineeDob ? ` · DOB ${formatShortDate(c.nomineeDob)}` : ""}`
                          : "Not recorded"}
                      </span>
                    </p>
                    {c.nomineeAddress ? <p className="text-muted">{c.nomineeAddress}</p> : null}
                  </div>
                </div>

                <div className="rounded-xl border border-line p-4">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                    <PenTool className="size-3.5" /> Signature specimen
                  </h4>
                  <div className="mt-3 flex h-28 items-center justify-center overflow-hidden rounded-xl border border-dashed border-line bg-surface2/40">
                    {sigUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={sigUrl} alt="Customer signature specimen" className="max-h-24 w-auto object-contain" />
                    ) : (
                      <p className="text-xs text-muted">No signature image uploaded yet.</p>
                    )}
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-muted">
                    Serial: {c.signatureSerialNo ?? "—"} · Protected private storage
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-line/70 bg-surface2/40 px-3 py-2 text-[11px] text-muted">
                Single-identity relation: <span className="font-mono text-ink">banking.users</span> ({c.userId ?? "—"}) →{" "}
                <span className="font-mono text-ink">banking.customers</span> ({c.id}) →{" "}
                <strong className="text-ink">{data.accounts.length}</strong> linked account(s)
              </div>
            </div>
          ) : null}

          {tab === 1 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted">
                  All bank accounts linked to CIF <span className="font-mono font-semibold text-ink">{c.customerNo}</span>.
                </p>
                {canOpenAccount ? (
                  <Button size="sm" onClick={() => setOpenAcct(true)}>
                    <Plus className="size-3.5" /> Open additional account
                  </Button>
                ) : null}
              </div>
              {!kycApproved ? (
                <MuiAlert severity="warning" sx={{ borderRadius: 2, fontSize: 12 }}>
                  Customer KYC must be approved by an authorized checker before new accounts can be opened or activated.
                </MuiAlert>
              ) : null}
              {data.accounts.length === 0 ? (
                <PortalEmptyState
                  title="No accounts linked yet"
                  description={kycApproved ? "Click Open account to link Savings, Current, Salary, FD, or RD accounts." : "Approve customer KYC first to open accounts."}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                        <th className="px-3 py-2.5">Account Number</th>
                        <th className="px-3 py-2.5">Product</th>
                        <th className="px-3 py-2.5">Branch / IFSC</th>
                        <th className="px-3 py-2.5">Nominee</th>
                        <th className="px-3 py-2.5 text-right">Ledger Balance</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5 text-right">Opened</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/60">
                      {data.accounts.map((a) => (
                        <tr key={a.id} className="hover:bg-surface2/50">
                          <td className="px-3 py-3 font-mono font-semibold text-ink">
                            <span className="inline-flex items-center gap-1.5">
                              <Wallet className="size-3.5 text-brand" /> {a.accountNumber}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-ink">{a.productName ?? a.productCode ?? "—"}</div>
                            <div className="text-[11px] text-muted">{a.productCategory ?? "DEPOSIT"}</div>
                          </td>
                          <td className="px-3 py-3 text-muted">
                            <div>{a.branchName ?? "—"}</div>
                            <div className="font-mono text-[11px]">{a.ifsc}</div>
                          </td>
                          <td className="px-3 py-3 text-muted">
                            {a.nomineeName ? `${a.nomineeName} (${a.nomineeRelation ?? "—"})` : "CIF default"}
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-semibold text-ink">
                            {formatINR(a.ledgerBalancePaise)}
                          </td>
                          <td className="px-3 py-3"><StatusBadge status={a.status} /></td>
                          <td className="px-3 py-3 text-right text-muted">{formatShortDate(a.openedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}

          {tab === 2 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-line p-4">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                  <Landmark className="size-3.5" /> Fixed &amp; Recurring Deposits ({data.deposits.length})
                </h4>
                {data.deposits.length === 0 ? (
                  <p className="mt-3 text-xs text-muted">No FD/RD certificates booked for this customer.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {data.deposits.map((d) => (
                      <li key={d.id} className="flex items-center justify-between gap-2 rounded-lg border border-line/70 p-2.5">
                        <div>
                          <p className="font-semibold text-ink">
                            {d.type} · <span className="font-mono">{d.certificateNo}</span>
                          </p>
                          <p className="text-[11px] text-muted">
                            {d.tenureMonths}m @ {formatRateBps(d.interestRateBps)} · Matures {formatShortDate(d.maturityDate)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-semibold text-ink">{formatINR(d.principalPaise)}</p>
                          <StatusBadge status={d.status} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-line p-4">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                  <Link2 className="size-3.5" /> Loans ({data.loans.length})
                </h4>
                {data.loans.length === 0 ? (
                  <p className="mt-3 text-xs text-muted">No loan accounts linked to this customer.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {data.loans.map((l) => (
                      <li key={l.id} className="flex items-center justify-between gap-2 rounded-lg border border-line/70 p-2.5">
                        <div>
                          <p className="font-semibold text-ink">
                            {l.productName} · <span className="font-mono">{l.loanNo}</span>
                          </p>
                          <p className="text-[11px] text-muted">
                            EMI {formatINR(l.emiPaise)} @ {formatRateBps(l.interestRateBps)} · Due {formatShortDate(l.nextDueDate)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-semibold text-ink">{formatINR(l.outstandingPaise)}</p>
                          <StatusBadge status={l.status} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}

          {tab === 3 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-line p-4">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                  <CreditCard className="size-3.5" /> Cards ({data.cards.length})
                </h4>
                {data.cards.length === 0 ? (
                  <p className="mt-3 text-xs text-muted">No debit or credit cards issued.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {data.cards.map((card) => (
                      <li key={card.id} className="flex items-center justify-between gap-2 rounded-lg border border-line/70 p-2.5">
                        <div>
                          <p className="font-semibold text-ink">{card.network} {card.type}</p>
                          <p className="font-mono text-[11px] text-muted">{card.maskedNumber}</p>
                        </div>
                        <StatusBadge status={card.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-line p-4">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                  <FileText className="size-3.5" /> Cheque Books ({data.chequeBooks.length})
                </h4>
                {data.chequeBooks.length === 0 ? (
                  <p className="mt-3 text-xs text-muted">No cheque book requests recorded.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {data.chequeBooks.map((cb) => (
                      <li key={cb.id} className="flex items-center justify-between gap-2 rounded-lg border border-line/70 p-2.5">
                        <div>
                          <p className="font-mono font-semibold text-ink">
                            #{cb.startSerial}–#{cb.endSerial}
                          </p>
                          <p className="text-[11px] text-muted">
                            {cb.leavesUsed} used · Requested {formatShortDate(cb.requestedAt)}
                          </p>
                        </div>
                        <StatusBadge status={cb.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}

          {tab === 4 ? (
            data.transactions.length === 0 ? (
              <PortalEmptyState
                title="No posted transactions"
                description="Journal entries affecting this customer's linked accounts will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <th className="px-3 py-2.5">Reference</th>
                      <th className="px-3 py-2.5">Account</th>
                      <th className="px-3 py-2.5">Narration</th>
                      <th className="px-3 py-2.5">Channel</th>
                      <th className="px-3 py-2.5 text-right">Debit</th>
                      <th className="px-3 py-2.5 text-right">Credit</th>
                      <th className="px-3 py-2.5 text-right">Posted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {data.transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-surface2/50">
                        <td className="px-3 py-2.5 font-mono font-semibold text-ink">{tx.reference}</td>
                        <td className="px-3 py-2.5 font-mono text-muted">{tx.accountNumber ?? "—"}</td>
                        <td className="px-3 py-2.5 text-ink">{tx.narration}</td>
                        <td className="px-3 py-2.5 text-muted">{tx.channel}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-rose-700 dark:text-rose-300">
                          {tx.debitPaise > 0 ? formatINR(tx.debitPaise) : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-300">
                          {tx.creditPaise > 0 ? formatINR(tx.creditPaise) : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right text-muted">{formatDateTime(tx.postedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : null}

          {tab === 5 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted">
                  Private KYC documents stored in PostgreSQL under tenant isolation and branch scoping.
                </p>
                {canUpdateCustomer ? (
                  <Button size="sm" onClick={() => setDocOpen(true)}>
                    <FileUp className="size-3.5" /> Upload document
                  </Button>
                ) : null}
              </div>
              {data.documents.length === 0 ? (
                <PortalEmptyState
                  title="No documents uploaded"
                  description="Upload PAN, Aadhaar (masked), customer photograph, or signature specimen."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                        <th className="px-3 py-2.5">Type</th>
                        <th className="px-3 py-2.5">File / Ref</th>
                        <th className="px-3 py-2.5">Size</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Uploaded</th>
                        <th className="px-3 py-2.5 text-right">Preview</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/60">
                      {data.documents.map((d) => (
                        <tr key={d.id} className="hover:bg-surface2/50">
                          <td className="px-3 py-2.5 font-semibold text-ink">{d.documentType.replaceAll("_", " ")}</td>
                          <td className="px-3 py-2.5 text-muted">
                            <div>{d.originalFilename ?? "document"}</div>
                            {d.documentRefMask ? <div className="font-mono text-[11px]">{d.documentRefMask}</div> : null}
                          </td>
                          <td className="px-3 py-2.5 text-muted">{Math.max(1, Math.round(d.sizeBytes / 1024))} KB</td>
                          <td className="px-3 py-2.5"><StatusBadge status={d.verificationStatus} /></td>
                          <td className="px-3 py-2.5 text-muted">{formatDateTime(d.uploadedAt)}</td>
                          <td className="px-3 py-2.5 text-right">
                            <a
                              href={`/api/branch/customers/${c.id}/documents/${d.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-7 items-center rounded-lg border border-line px-2.5 text-[11px] font-semibold text-brand hover:bg-brand/5"
                            >
                              Open
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}

          {tab === 6 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted">Customer service requests scoped to this branch.</p>
                {canCreateServiceReq ? (
                  <Button size="sm" onClick={() => setSrOpen(true)}>
                    <Headphones className="size-3.5" /> New service request
                  </Button>
                ) : null}
              </div>
              {data.serviceRequests.length === 0 ? (
                <PortalEmptyState
                  title="No service requests"
                  description="Log cheque book, nominee update, address change, or passbook requests here."
                />
              ) : (
                <div className="space-y-2.5">
                  {data.serviceRequests.map((sr) => (
                    <div key={sr.id} className="rounded-xl border border-line p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-ink">
                            <span className="font-mono text-xs text-brand">{sr.requestRef}</span> · {sr.subject}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">{sr.description}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={sr.priority} />
                          <StatusBadge status={sr.status} />
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] text-muted">
                        {sr.category.replaceAll("_", " ")} · Created {formatDateTime(sr.createdAt)}
                        {sr.createdByName ? ` by ${sr.createdByName}` : ""}
                        {sr.resolutionNote ? ` · Resolution: ${sr.resolutionNote}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {tab === 7 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-line p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Maker-Checker Approvals ({data.approvals.length})
                </h4>
                {data.approvals.length === 0 ? (
                  <p className="mt-3 text-xs text-muted">No approval requests linked to this customer.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {data.approvals.map((a) => (
                      <li key={a.id} className="rounded-lg border border-line/70 p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-ink">{a.title}</span>
                          <StatusBadge status={a.status} />
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {a.actionType} · Maker: {a.makerName}
                          {a.checkerName ? ` · Checker: ${a.checkerName}` : ""}
                        </p>
                        {a.comment ? <p className="mt-1 text-[11px] text-ink">Note: {a.comment}</p> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-line p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Audit Activity ({data.activity.length})
                </h4>
                {data.activity.length === 0 ? (
                  <p className="mt-3 text-xs text-muted">No audit events recorded.</p>
                ) : (
                  <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto text-xs">
                    {data.activity.map((ev) => (
                      <li key={ev.id} className="flex items-start justify-between gap-2 border-b border-line/60 pb-2 last:border-0">
                        <div>
                          <p className="font-medium text-ink">{ev.action.replaceAll(".", " · ")}</p>
                          <p className="text-[11px] text-muted">{ev.actorName ?? "System"}</p>
                        </div>
                        <span className="shrink-0 text-[11px] text-muted">{formatDateTime(ev.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </CardBody>
      </Card>

      {/* Open Account Dialog */}
      <OpenAccountDialog
        target={
          openAcct
            ? {
                id: c.id,
                customerNo: c.customerNo,
                fullName: c.fullName,
                kycStatus: c.kycStatus,
                status: c.status,
                primaryBranchId: c.branchId,
              }
            : null
        }
        mode={mode}
        branches={branches}
        onClose={() => setOpenAcct(false)}
        onSuccess={(res) => {
          setOpenAcct(false);
          setNotice(
            res.status === "PENDING_APPROVAL"
              ? `Account ${res.accountNumber} (${res.productName}) submitted for checker approval.`
              : `Account ${res.accountNumber} (${res.productName}) opened and linked to ${c.fullName}.`,
          );
          void load();
          onMutated?.();
        }}
      />

      {/* Upload Document Dialog */}
      <Dialog open={docOpen} onClose={() => !docSaving && setDocOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={(e) => void handleUploadDoc(e)}>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>Upload private KYC document</DialogTitle>
          <DialogContent>
            <Stack spacing={2.25} sx={{ mt: 0.5 }}>
              {docError ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{docError}</MuiAlert> : null}
              <TextField
                select
                label="Document type"
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                fullWidth
              >
                <MenuItem value="AADHAAR_MASKED">Masked Aadhaar</MenuItem>
                <MenuItem value="PAN_CARD">PAN Card</MenuItem>
                <MenuItem value="PASSPORT">Passport</MenuItem>
                <MenuItem value="VOTER_ID">Voter ID</MenuItem>
                <MenuItem value="DRIVING_LICENSE">Driving License</MenuItem>
                <MenuItem value="ADDRESS_PROOF">Address Proof</MenuItem>
                <MenuItem value="CUSTOMER_PHOTO">Customer Photograph</MenuItem>
                <MenuItem value="SIGNATURE_PHOTO">Signature Specimen</MenuItem>
              </TextField>
              <TextField
                label="Document reference (masked on save)"
                value={docRef}
                onChange={(e) => setDocRef(e.target.value)}
                fullWidth
              />
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface2/40 p-4 text-center text-xs hover:border-brand">
                <input
                  type="file"
                  className="sr-only"
                  accept={docType.endsWith("_PHOTO") ? "image/jpeg,image/png,image/webp" : ".pdf,image/jpeg,image/png,image/webp"}
                  onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                />
                <FileUp className="mb-1.5 size-5 text-brand" />
                <span className="font-semibold text-ink">{docFile ? docFile.name : "Select file (max 5 MB)"}</span>
              </label>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <MuiButton onClick={() => setDocOpen(false)} disabled={docSaving} color="inherit" variant="outlined">
              Cancel
            </MuiButton>
            <MuiButton
              type="submit"
              variant="contained"
              disabled={docSaving || !docFile}
              startIcon={docSaving ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {docSaving ? "Uploading…" : "Upload"}
            </MuiButton>
          </DialogActions>
        </form>
      </Dialog>

      {/* New Service Request Dialog */}
      <Dialog open={srOpen} onClose={() => !srSaving && setSrOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={(e) => void handleCreateServiceRequest(e)}>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>Log service request</DialogTitle>
          <DialogContent>
            <Stack spacing={2.25} sx={{ mt: 0.5 }}>
              {srError ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{srError}</MuiAlert> : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField select label="Category" value={srCategory} onChange={(e) => setSrCategory(e.target.value)}>
                  {SERVICE_CATEGORIES.map((cat) => (
                    <MenuItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField select label="Priority" value={srPriority} onChange={(e) => setSrPriority(e.target.value)}>
                  <MenuItem value="LOW">Low</MenuItem>
                  <MenuItem value="NORMAL">Normal</MenuItem>
                  <MenuItem value="HIGH">High</MenuItem>
                  <MenuItem value="URGENT">Urgent</MenuItem>
                </TextField>
              </div>
              {data.accounts.length > 0 ? (
                <TextField
                  select
                  label="Linked account (optional)"
                  value={srAccountId}
                  onChange={(e) => setSrAccountId(e.target.value)}
                >
                  <MenuItem value="">All / Customer level</MenuItem>
                  {data.accounts.map((a) => (
                    <MenuItem key={a.id} value={a.id}>
                      {a.accountNumber} · {a.productName ?? "Account"}
                    </MenuItem>
                  ))}
                </TextField>
              ) : null}
              <TextField
                required
                label="Subject"
                value={srSubject}
                onChange={(e) => setSrSubject(e.target.value)}
                slotProps={{ htmlInput: { minLength: 3, maxLength: 200 } }}
              />
              <TextField
                required
                multiline
                rows={3}
                label="Description"
                value={srDescription}
                onChange={(e) => setSrDescription(e.target.value)}
                slotProps={{ htmlInput: { minLength: 5, maxLength: 1000 } }}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <MuiButton onClick={() => setSrOpen(false)} disabled={srSaving} color="inherit" variant="outlined">
              Cancel
            </MuiButton>
            <MuiButton
              type="submit"
              variant="contained"
              disabled={srSaving}
              startIcon={srSaving ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {srSaving ? "Saving…" : "Create request"}
            </MuiButton>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}

function Kpi({ label, value, hint, mono }: { label: string; value: string; hint?: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-line/80 bg-surface2/40 px-3.5 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-1 text-sm font-bold text-ink ${mono ? "font-mono" : ""}`}>{value}</p>
      {hint ? <p className="text-[11px] text-muted">{hint}</p> : null}
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-line/70 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-1 truncate text-xs font-semibold text-ink ${mono ? "font-mono" : ""}`}>{value}</p>
    </div>
  );
}
