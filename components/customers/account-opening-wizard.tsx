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
import InputAdornment from "@mui/material/InputAdornment";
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

const MIN_OPENING_RUPEES = 500;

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
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [nomineeName, setNomineeName] = useState("");
  const [nomineeRelation, setNomineeRelation] = useState("");
  const [nomineeDob, setNomineeDob] = useState("");
  const [nomineeAddress, setNomineeAddress] = useState("");
  const [openingDeposit, setOpeningDeposit] = useState(String(MIN_OPENING_RUPEES));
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
        if (metaRes.products?.length) {
          setSelectedProductIds(metaRes.products.map((p) => p.id));
          const maxMinR = Math.max(
            MIN_OPENING_RUPEES,
            ...metaRes.products.map((p) => (p.minBalancePaise ?? 0) / 100),
          );
          setOpeningDeposit(String(maxMinR));
        }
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
  const selectedProducts = products.filter((p) => selectedProductIds.includes(p.id));
  const firstProduct = selectedProducts[0];
  const requiredMinRupees = Math.max(
    MIN_OPENING_RUPEES,
    ...firstProduct?.minBalancePaise ? [firstProduct.minBalancePaise! / 100] : [],
  );
  const depositValue = Number(openingDeposit);
  const isKycApproved =
    selectedCustomer != null &&
    (selectedCustomer.status === "ACTIVE" || selectedCustomer.kyc_status === "VERIFIED");

  const handleSelectProduct = (product: ProductOption) => {
    const newIds = selectedProductIds.includes(product.id)
      ? selectedProductIds.filter((id) => id !== product.id)
      : [...selectedProductIds, product.id];
    setSelectedProductIds(newIds);
    const minForProduct = Math.max(MIN_OPENING_RUPEES, (product.minBalancePaise ?? 0) / 100);
    if (!Number.isFinite(depositValue) || depositValue < minForProduct) {
      setOpeningDeposit(String(minForProduct));
    }
  };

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
    if (step === 1 && selectedProductIds.length === 0) {
      setError("Please select a banking product.");
      return;
    }
    if (step === 2) {
      if (!Number.isFinite(depositValue) || depositValue < requiredMinRupees) {
        setError(`Minimum opening balance is ${formatINR(requiredMinRupees * 100)} (INR).`);
        return;
      }
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSubmit = async () => {
    if (!selectedCustomer || selectedProductIds.length === 0) return;
    if (!Number.isFinite(depositValue) || depositValue < requiredMinRupees) {
      setError(`Minimum opening balance is ${formatINR(requiredMinRupees * 100)} (INR).`);
      return;
    }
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
          productId: selectedProductIds[0],
          productIds: selectedProductIds,
          currency: "INR",
          nomineeName: nomineeName.trim() || undefined,
          nomineeRelation: nomineeRelation.trim() || undefined,
          nomineeDob: nomineeDob || undefined,
          nomineeAddress: nomineeAddress.trim() || undefined,
          openingDepositRupees: depositValue,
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
          <div className="mx-auto max-w-2xl space-y-6 py-4">
            <div className="flex items-start gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-6" />
              </span>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-ink">Account opening submitted</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Linked directly to existing customer <span className="font-mono font-semibold text-ink">{result.customerNo}</span> — no duplicate customer record created.
                </p>
              </div>
            </div>

            <div className="grid divide-y divide-line border-y border-line sm:grid-cols-2 sm:divide-y-0">
              <SummaryItem label="Generated Account Number" value={result.accountNumber} mono />
              <SummaryItem label="Branch IFSC" value={result.ifsc} mono />
              <SummaryItem label="Product" value={result.productName} />
              <SummaryItem label="Account Status" value={<StatusBadge status={result.status} />} />
              <SummaryItem label="Opening Deposit (INR)" value={formatINR(Math.round(depositValue * 100))} mono />
              <SummaryItem label="Approval Reference" value={result.approvalId ? result.approvalId.slice(0, 12) : "—"} mono />
            </div>

            <p className="text-xs text-muted">
              An authorized checker (Branch Manager or Head Office) must approve this request in Approval Tracking to activate the account and post the opening deposit journal in Indian Rupees (INR).
            </p>

            <div className="flex flex-wrap gap-2.5">
              <Link
                href={`/branch/customers/${result.customerId}`}
                className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-brand px-4 text-xs font-semibold text-white transition-opacity hover:opacity-95"
              >
                Open Customer 360
              </Link>
              <Link
                href="/branch/approvals"
                className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface2"
              >
                Track Approval Status
              </Link>
              <MuiButton
                variant="outlined"
                onClick={() => {
                  setResult(null);
                  setStep(0);
                  setOpeningDeposit(String(requiredMinRupees));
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
        subtitle="Minimum opening balance ₹500.00 (INR) · linked directly to an existing KYC-approved customer"
        action={
          assignedBranch ? (
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <Building2 className="size-3.5 text-brand" />
              <span className="font-semibold text-ink">{assignedBranch.branchCode}</span>
              <span aria-hidden>·</span>
              <span>{assignedBranch.name}</span>
              <span aria-hidden>·</span>
              <span>INR (₹)</span>
            </div>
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
            <div className="overflow-x-auto pb-1">
              <Stepper activeStep={step} alternativeLabel sx={{ minWidth: 460 }}>
                {STEPS.map((label) => (
                  <Step key={label}>
                    <StepLabel>{label}</StepLabel>
                  </Step>
                ))}
              </Stepper>
            </div>

            {error ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{error}</MuiAlert> : null}

            <div className="border-t border-line/70 pt-5">
              {step === 0 ? (
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search existing branch customer by name, CIF, mobile, or email…"
                      className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none transition-colors focus:border-brand"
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
                            className={`rounded-xl border p-3.5 text-left transition-all duration-150 ${
                              active
                                ? "border-brand bg-brand/5 ring-1 ring-brand/30"
                                : "border-line bg-surface hover:border-brand/50"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-ink">{c.full_name}</p>
                                <p className="font-mono text-xs text-muted">{c.customer_no}</p>
                              </div>
                              <StatusBadge status={kycOk ? "ACTIVE" : c.kyc_status || c.status} />
                            </div>
                            <p className="mt-2 text-xs text-muted">
                              {c.email ?? c.mobile ?? "—"} <span aria-hidden>·</span> {c.account_count ?? 0} account(s)
                            </p>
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
                      const active = selectedProductIds.includes(p.id);
                      const minDisplayPaise = Math.max(MIN_OPENING_RUPEES * 100, p.minBalancePaise ?? 0);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleSelectProduct(p)}
                          className={`rounded-xl border p-4 text-left transition-all duration-150 ${
                            active
                              ? "border-brand bg-brand/5 ring-1 ring-brand/30"
                              : "border-line bg-surface hover:border-brand/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-muted">
                            <span className="inline-flex items-center gap-1.5 font-medium text-brand">
                              <Landmark className="size-3.5" /> {p.category}
                            </span>
                            <span className="font-mono font-semibold">{p.productTypeCode}</span>
                          </div>
                          <p className="mt-2.5 text-sm font-bold text-ink">{p.name}</p>
                          <p className="mt-1 text-xs text-muted">
                            Rate <strong className="tabular text-ink">{formatRateBps(p.interestRateBps)}</strong>
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            Min balance <strong className="font-mono tabular text-ink">{formatINR(minDisplayPaise)}</strong>
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              ) : null}

              {step === 2 ? (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <TextField
                      required
                      label="Opening deposit"
                      type="number"
                      value={openingDeposit}
                      onChange={(e) => setOpeningDeposit(e.target.value)}
                      error={Number.isFinite(depositValue) && depositValue < requiredMinRupees}
                      helperText={`Minimum opening balance: ${formatINR(requiredMinRupees * 100)} (INR)`}
                      slotProps={{
                        htmlInput: { min: requiredMinRupees, step: "0.01", className: "tabular font-mono" },
                        input: {
                          startAdornment: <InputAdornment position="start">₹</InputAdornment>,
                          endAdornment: <InputAdornment position="end">INR</InputAdornment>,
                        },
                      }}
                    />
                    <TextField
                      label="Currency"
                      value="INR · Indian Rupee (₹)"
                      disabled
                      helperText="Standard settlement currency"
                    />
                    <TextField
                      label="Nominee name (optional)"
                      value={nomineeName}
                      onChange={(e) => setNomineeName(e.target.value)}
                      helperText="Defaults to customer's CIF nominee"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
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

              {step === 3 && selectedCustomer && selectedProductIds.length > 0 ? (
                <div className="space-y-4">
                  <p className="text-xs text-muted">
                    Account number will be generated atomically using your bank&apos;s configured format and submitted for checker activation. Currency is set to <strong className="text-ink">Indian Rupees (₹ · INR)</strong>.
                  </p>
                  <div className="grid divide-y divide-line border-y border-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
                    <SummaryItem label="Customer" value={selectedCustomer.full_name} />
                    <SummaryItem label="Customer ID (CIF)" value={selectedCustomer.customer_no} mono />
                    <SummaryItem label="Existing Accounts" value={String(selectedCustomer.account_count ?? 0)} />
                    <SummaryItem label="Selected Product" value={`${firstProduct?.name} (${firstProduct?.productTypeCode})`} />
                    <SummaryItem label="Interest Rate" value={formatRateBps(firstProduct?.interestRateBps ?? 0)} />
                    <SummaryItem label="Opening Deposit" value={formatINR(Math.round(depositValue * 100))} mono />
                    <SummaryItem label="Currency" value="INR (₹)" />
                    <SummaryItem label="Branch" value={assignedBranch ? `${assignedBranch.branchCode} · ${assignedBranch.name}` : "—"} />
                    <SummaryItem label="Nominee" value={nomineeName || "Default CIF nominee"} />
                  </div>
                </div>
              ) : null}
            </div>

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

function SummaryItem({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="px-2 py-3 sm:border-b sm:border-line/70">
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <div className={`mt-1 truncate text-sm font-semibold text-ink ${mono ? "font-mono tabular" : ""}`}>{value}</div>
    </div>
  );
}
