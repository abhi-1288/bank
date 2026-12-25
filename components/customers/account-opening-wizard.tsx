"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Landmark,
  Search,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import MuiAlert from "@mui/material/Alert";
import MuiButton from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Stepper from "@mui/material/Stepper";
import TextField from "@mui/material/TextField";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/http/client";
import { formatINR, formatRateBps } from "@/lib/format";
import type { AssignedBranchMeta, CustomerRow, ProductOption } from "@/components/customers/types";

const STEPS = [
  "Select Customer",
  "Choose Product",
  "Nominee & Deposit",
  "Review & Submit",
] as const;

export function AccountOpeningWizard() {
  const searchParams = useSearchParams();
  const initialCustomerId = searchParams.get("customerId") ?? "";

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [assignedBranch, setAssignedBranch] = useState<AssignedBranchMeta | null>(null);

  const [search, setSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState(initialCustomerId);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [nomineeName, setNomineeName] = useState("");
  const [nomineeRelation, setNomineeRelation] = useState("");
  const [nomineeDob, setNomineeDob] = useState("");
  const [nomineeAddress, setNomineeAddress] = useState("");
  const [openingDeposit, setOpeningDeposit] = useState("0");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    accountNumber: string;
    ifsc: string;
    productName: string;
    status: string;
    customerNo: string;
    customerId: string;
    approvalId: string | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<{ items: CustomerRow[] }>("/api/branch/customers?limit=100"),
      apiFetch<{ assignedBranch: AssignedBranchMeta | null; products: ProductOption[] }>("/api/v1/branch/products"),
    ])
      .then(([custRes, metaRes]) => {
        if (!active) return;
        setCustomers(custRes.items ?? []);
        setProducts(metaRes.products ?? []);
        setAssignedBranch(metaRes.assignedBranch);
        if (metaRes.products?.[0]) setSelectedProductId(metaRes.products[0].id);
        if (initialCustomerId && (custRes.items ?? []).some((c) => c.customer_id === initialCustomerId)) {
          setSelectedCustomerId(initialCustomerId);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Unable to load customers and products.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialCustomerId]);

  const filteredCustomers = useMemo(
    () =>
      customers.filter((c) => {
        if (!search.trim()) return true;
        return `${c.full_name} ${c.customer_no} ${c.email ?? ""} ${c.mobile ?? ""}`
          .toLowerCase()
          .includes(search.toLowerCase());
      }),
    [customers, search],
  );

  const selectedCustomer = customers.find((c) => c.customer_id === selectedCustomerId) ?? null;
  const selectedProduct = products.find((p) => p.id === selectedProductId) ?? null;
  const isKycApproved =
    selectedCustomer != null &&
    (selectedCustomer.status === "ACTIVE" || selectedCustomer.kyc_status === "VERIFIED");

  const handleNext = () => {
    setError(null);
    if (step === 0) {
      if (!selectedCustomer) {
        setError("Select an existing customer first.");
        return;
      }
      if (!isKycApproved) {
        setError("This customer's KYC is not verified yet. Approve KYC before opening a bank account.");
        return;
      }
    }
    if (step === 1 && !selectedProduct) {
      setError("Please select a banking product.");
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSubmit = async () => {
    if (!selectedCustomer || !selectedProduct) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        account: {
          accountNumber: string;
          ifsc: string;
          productName: string;
          status: string;
          customerNo: string;
          customerId: string;
          approvalId: string | null;
        };
      }>(`/api/branch/customers/${selectedCustomer.customer_id}/accounts`, {
        method: "POST",
        body: JSON.stringify({
          productId: selectedProduct.id,
          nomineeName: nomineeName.trim() || undefined,
          nomineeRelation: nomineeRelation.trim() || undefined,
          nomineeDob: nomineeDob || undefined,
          nomineeAddress: nomineeAddress.trim() || undefined,
          openingDepositRupees: Number(openingDeposit) || 0,
          notes: notes.trim() || undefined,
          submitForApproval: true,
        }),
      });
      setResult(res.account);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit account opening request.");
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <Card>
        <CardBody>
          <div className="mx-auto max-w-2xl space-y-5 py-4">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-6" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-ink">Account opening submitted</h2>
                <p className="text-xs text-muted">
                  Linked directly to existing customer <span className="font-mono font-semibold">{result.customerNo}</span> — zero duplicate customer identity created.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Tile label="Generated Account Number" value={result.accountNumber} mono />
              <Tile label="Branch IFSC" value={result.ifsc} mono />
              <Tile label="Product" value={result.productName} />
              <Tile label="Account Status" value={<StatusBadge status={result.status} />} />
              <Tile label="Opening Deposit" value={formatINR(Math.round((Number(openingDeposit) || 0) * 100))} mono />
              <Tile label="Approval Ref" value={result.approvalId ? result.approvalId.slice(0, 12) : "—"} mono />
            </div>

            <MuiAlert severity="info" variant="outlined" sx={{ borderRadius: 2, fontSize: 12 }}>
              An authorized checker (Branch Manager / Head Office) must approve this request in Approval Tracking to activate the account and post the opening deposit journal.
            </MuiAlert>

            <div className="flex flex-wrap gap-2.5">
              <Link
                href={`/branch/customers/${result.customerId}`}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-xs font-semibold text-white hover:opacity-95"
              >
                Open Customer 360
              </Link>
              <Link
                href="/branch/approvals"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface2"
              >
                Track Approval Status
              </Link>
              <MuiButton
                variant="outlined"
                onClick={() => {
                  setResult(null);
                  setStep(0);
                  setOpeningDeposit("0");
                  setNotes("");
                }}
              >
                Open another account
              </MuiButton>
            </div>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title="Account opening wizard"
        subtitle="Open Savings, Current, Salary, FD, RD, or configured accounts linked to an existing KYC-approved customer"
        action={
          assignedBranch ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface2 px-3 py-1.5 text-xs font-semibold text-ink">
              <Building2 className="size-3.5 text-brand" />
              {assignedBranch.branchCode} · {assignedBranch.name}
            </span>
          ) : null
        }
      />
      <CardBody>
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted">
            <CircularProgress size={20} /> Loading branch customers and products…
          </div>
        ) : loadError ? (
          <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{loadError}</MuiAlert>
        ) : (
          <div className="space-y-6">
            <Stepper activeStep={step} alternativeLabel>
              {STEPS.map((label) => (
                <Step key={label}>
                  <StepLabel>{label}</StepLabel>
                </Step>
              ))}
            </Stepper>

            {error ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{error}</MuiAlert> : null}

            {step === 0 ? (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search existing branch customer by name, CIF, mobile, or email…"
                    className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none focus:border-brand"
                  />
                </div>

                {filteredCustomers.length === 0 ? (
                  <MuiAlert severity="info" sx={{ borderRadius: 2 }}>
                    No matching branch customers found. Register the customer first under{" "}
                    <Link href="/branch/customers/new" className="font-semibold underline">
                      Register customer
                    </Link>
                    .
                  </MuiAlert>
                ) : (
                  <div className="grid max-h-[360px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                    {filteredCustomers.map((c) => {
                      const active = c.customer_id === selectedCustomerId;
                      const kycOk = c.status === "ACTIVE" || c.kyc_status === "VERIFIED";
                      return (
                        <button
                          key={c.customer_id}
                          type="button"
                          onClick={() => setSelectedCustomerId(c.customer_id)}
                          className={`rounded-xl border p-3 text-left transition-all ${
                            active
                              ? "border-brand bg-brand/5 ring-2 ring-brand/20"
                              : "border-line bg-surface hover:border-brand/50"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-ink">{c.full_name}</p>
                              <p className="font-mono text-[11px] text-muted">{c.customer_no}</p>
                            </div>
                            <StatusBadge status={kycOk ? "ACTIVE" : c.kyc_status || c.status} />
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                            <span>{c.email ?? c.mobile ?? "—"}</span>
                            <span>{c.account_count ?? 0} account(s)</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedCustomer && !isKycApproved ? (
                  <MuiAlert
                    severity="warning"
                    icon={<ShieldAlert className="size-4" />}
                    sx={{ borderRadius: 2, fontSize: 12 }}
                  >
                    <strong>{selectedCustomer.full_name}</strong> ({selectedCustomer.customer_no}) has pending KYC. An authorized checker must verify KYC before an account can be opened.{" "}
                    <Link href={`/branch/customers/${selectedCustomer.customer_id}`} className="font-semibold underline">
                      Open Customer 360
                    </Link>
                  </MuiAlert>
                ) : null}
              </div>
            ) : null}

            {step === 1 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {products.length === 0 ? (
                  <MuiAlert severity="warning" sx={{ borderRadius: 2, gridColumn: "1 / -1" }}>
                    No active banking products are configured yet. Ask your Bank Administrator to configure products.
                  </MuiAlert>
                ) : (
                  products.map((p) => {
                    const active = p.id === selectedProductId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedProductId(p.id)}
                        className={`rounded-xl border p-4 text-left transition-all ${
                          active
                            ? "border-brand bg-brand/5 ring-2 ring-brand/20"
                            : "border-line bg-surface hover:border-brand/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
                            <Landmark className="size-3.5" /> {p.category}
                          </span>
                          <span className="rounded-md bg-surface2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted">
                            {p.productTypeCode}
                          </span>
                        </div>
                        <p className="mt-2 text-sm font-bold text-ink">{p.name}</p>
                        <p className="mt-1 text-xs text-muted">
                          Interest: <strong className="text-ink">{formatRateBps(p.interestRateBps)}</strong>
                        </p>
                        <p className="text-xs text-muted">
                          Min balance: <strong className="text-ink">{formatINR(p.minBalancePaise)}</strong>
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    label="Opening deposit (₹)"
                    type="number"
                    slotProps={{ htmlInput: { min: 0, step: "0.01" } }}
                    value={openingDeposit}
                    onChange={(e) => setOpeningDeposit(e.target.value)}
                    helperText="Balanced journal entry posts only when approved & activated"
                  />
                  <TextField
                    label="Nominee name (optional — defaults to CIF nominee)"
                    value={nomineeName}
                    onChange={(e) => setNomineeName(e.target.value)}
                  />
                  <TextField
                    label="Nominee relation"
                    value={nomineeRelation}
                    onChange={(e) => setNomineeRelation(e.target.value)}
                    placeholder="e.g. Spouse, Parent"
                  />
                  <TextField
                    label="Nominee DOB"
                    type="date"
                    slotProps={{ inputLabel: { shrink: true } }}
                    value={nomineeDob}
                    onChange={(e) => setNomineeDob(e.target.value)}
                  />
                </div>
                <TextField
                  fullWidth
                  label="Nominee address"
                  value={nomineeAddress}
                  onChange={(e) => setNomineeAddress(e.target.value)}
                />
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  label="Remarks / document checklist notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Confirm account opening form and KYC docs verified"
                />
              </div>
            ) : null}

            {step === 3 && selectedCustomer && selectedProduct ? (
              <div className="space-y-4">
                <MuiAlert severity="info" variant="outlined" sx={{ borderRadius: 2, fontSize: 12 }}>
                  Account number will be generated atomically using your bank&apos;s configured numbering format and submitted to an authorized checker for activation.
                </MuiAlert>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Tile label="Customer" value={selectedCustomer.full_name} />
                  <Tile label="Customer ID (CIF)" value={selectedCustomer.customer_no} mono />
                  <Tile label="Existing Accounts" value={String(selectedCustomer.account_count ?? 0)} />
                  <Tile label="Selected Product" value={`${selectedProduct.name} (${selectedProduct.productTypeCode})`} />
                  <Tile label="Interest Rate" value={formatRateBps(selectedProduct.interestRateBps)} />
                  <Tile label="Opening Deposit" value={formatINR(Math.round((Number(openingDeposit) || 0) * 100))} mono />
                  <Tile label="Branch" value={assignedBranch ? `${assignedBranch.branchCode} · ${assignedBranch.name}` : "—"} />
                  <Tile label="Nominee" value={nomineeName || "Default CIF nominee"} />
                  <Tile label="Workflow" value="Maker-Checker Approval" />
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-between border-t border-line pt-4">
              <MuiButton
                variant="outlined"
                color="inherit"
                disabled={step === 0 || submitting}
                onClick={() => {
                  setError(null);
                  setStep((s) => Math.max(0, s - 1));
                }}
                startIcon={<ArrowLeft className="size-4" />}
              >
                Back
              </MuiButton>

              {step < STEPS.length - 1 ? (
                <MuiButton variant="contained" onClick={handleNext} endIcon={<ArrowRight className="size-4" />}>
                  Continue
                </MuiButton>
              ) : (
                <MuiButton
                  variant="contained"
                  disabled={submitting}
                  onClick={() => void handleSubmit()}
                  startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <Wallet className="size-4" />}
                >
                  {submitting ? "Submitting…" : "Submit account opening"}
                </MuiButton>
              )}
            </div>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function Tile({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-line/80 bg-surface2/30 px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <div className={`mt-1 truncate text-xs font-semibold text-ink ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}
