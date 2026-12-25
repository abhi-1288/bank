"use client";

import { useEffect, useState, type FormEvent } from "react";
import MuiAlert from "@mui/material/Alert";
import MuiButton from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { apiFetch } from "@/lib/http/client";
import { formatINR, formatRateBps } from "@/lib/format";
import type { BranchOption, Customer360Data, ProductOption } from "@/components/customers/types";

export interface OpenAccountTarget {
  id: string;
  customerNo: string;
  fullName: string;
  kycStatus?: string | null;
  status?: string | null;
  primaryBranchId: string | null;
}

export function OpenAccountDialog({
  target,
  mode,
  branches = [],
  onClose,
  onSuccess,
}: {
  target: OpenAccountTarget | null;
  mode: "BRANCH" | "BANK_ADMIN";
  branches?: BranchOption[];
  onClose: () => void;
  onSuccess: (result: {
    customerId: string;
    accountNumber: string;
    ifsc: string;
    productName: string;
    status: string;
    approvalId?: string | null;
  }) => void;
}) {
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [productId, setProductId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [nomineeName, setNomineeName] = useState("");
  const [nomineeRelation, setNomineeRelation] = useState("");
  const [openingDeposit, setOpeningDeposit] = useState("0");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kycReady, setKycReady] = useState(true);

  useEffect(() => {
    if (!target) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setError(null);
      setNotes("");
      setOpeningDeposit("0");
      setBranchId(target.primaryBranchId ?? branches[0]?.id ?? "");
      setLoading(true);
    });

    const detailUrl =
      mode === "BRANCH"
        ? `/api/branch/customers/${target.id}`
        : `/api/v1/bank-admin/customers/${target.id}`;

    apiFetch<Customer360Data>(detailUrl)
      .then((data) => {
        if (!active) return;
        const list = (data.products ?? []).filter((p) => p.category === "DEPOSIT" || p.category === "OTHER");
        const finalProducts = list.length ? list : data.products ?? [];
        setProducts(finalProducts);
        setProductId(finalProducts[0]?.id ?? "");
        setNomineeName(data.customer.nomineeName ?? "");
        setNomineeRelation(data.customer.nomineeRelation ?? "");
        setKycReady(data.customer.status === "ACTIVE" || data.customer.kycStatus === "VERIFIED");
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Unable to load banking products.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [target, mode, branches]);

  const selectedProduct = products.find((p) => p.id === productId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!target) return;
    setError(null);
    setSaving(true);
    try {
      const endpoint =
        mode === "BRANCH"
          ? `/api/branch/customers/${target.id}/accounts`
          : `/api/v1/bank-admin/customers/${target.id}/accounts`;

      const payload: Record<string, unknown> = {
        productId,
        openingDepositRupees: Number(openingDeposit) || 0,
        nomineeName: nomineeName.trim() || undefined,
        nomineeRelation: nomineeRelation.trim() || undefined,
        notes: notes.trim() || undefined,
      };
      if (mode === "BANK_ADMIN" && branchId) {
        payload.branchId = branchId;
      }

      const res = await apiFetch<{
        account: {
          accountNumber: string;
          ifsc: string;
          productName: string;
          status: string;
          approvalId?: string | null;
        };
      }>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      onSuccess({
        customerId: target.id,
        accountNumber: res.account.accountNumber,
        ifsc: res.account.ifsc,
        productName: res.account.productName,
        status: res.account.status,
        approvalId: res.account.approvalId,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open linked account.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={Boolean(target)}
      onClose={() => {
        if (!saving) onClose();
      }}
      maxWidth="sm"
      fullWidth
    >
      <form onSubmit={(e) => void handleSubmit(e)}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          Open linked bank account
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.25} sx={{ mt: 0.5 }}>
            <MuiAlert severity="info" variant="outlined" sx={{ borderRadius: 2, fontSize: 12 }}>
              Links a new account directly to existing customer <strong>{target?.fullName}</strong> (
              <span className="font-mono">{target?.customerNo}</span>) — no duplicate user or customer row is created.
            </MuiAlert>

            {!loading && !kycReady ? (
              <MuiAlert severity="warning" sx={{ borderRadius: 2, fontSize: 12 }}>
                Customer KYC must be approved by an authorized checker before an account can be opened or activated.
              </MuiAlert>
            ) : null}

            {error ? (
              <MuiAlert severity="error" sx={{ borderRadius: 2 }}>
                {error}
              </MuiAlert>
            ) : null}

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <CircularProgress size={26} />
              </div>
            ) : products.length === 0 ? (
              <MuiAlert severity="warning" sx={{ borderRadius: 2 }}>
                No active deposit products are configured for this bank yet.
              </MuiAlert>
            ) : (
              <>
                <TextField
                  select
                  fullWidth
                  required
                  label="Banking product"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                >
                  {products.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name} ({p.productTypeCode}) — {formatRateBps(p.interestRateBps)}
                      {p.minBalancePaise > 0 ? ` · Min ${formatINR(p.minBalancePaise)}` : ""}
                    </MenuItem>
                  ))}
                </TextField>

                {selectedProduct ? (
                  <p className="rounded-lg border border-line bg-surface2/60 px-3 py-2 text-[11px] text-muted">
                    Product code <strong className="font-mono text-ink">{selectedProduct.code}</strong> · Rate{" "}
                    <strong className="text-ink">{formatRateBps(selectedProduct.interestRateBps)}</strong> · Min balance{" "}
                    <strong className="text-ink">{formatINR(selectedProduct.minBalancePaise)}</strong>
                    {mode === "BRANCH" || selectedProduct.approvalRequired
                      ? " · Submitted for checker approval before activation"
                      : " · Activates immediately"}
                  </p>
                ) : null}

                {mode === "BANK_ADMIN" && branches.length > 0 ? (
                  <TextField
                    select
                    fullWidth
                    label="Home branch"
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                  >
                    {branches.map((b) => (
                      <MenuItem key={b.id} value={b.id}>
                        {b.branchCode} · {b.name}
                      </MenuItem>
                    ))}
                  </TextField>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Opening deposit (₹)"
                    type="number"
                    slotProps={{ htmlInput: { min: 0, step: "0.01" } }}
                    value={openingDeposit}
                    onChange={(e) => setOpeningDeposit(e.target.value)}
                    helperText="Posted upon approval & activation"
                  />
                  <TextField
                    label="Nominee name"
                    value={nomineeName}
                    onChange={(e) => setNomineeName(e.target.value)}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Nominee relation"
                    value={nomineeRelation}
                    onChange={(e) => setNomineeRelation(e.target.value)}
                    placeholder="e.g. Spouse, Parent"
                  />
                  <TextField
                    label="Notes / remarks"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional maker note"
                  />
                </div>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <MuiButton onClick={onClose} disabled={saving} color="inherit" variant="outlined">
            Cancel
          </MuiButton>
          <MuiButton
            type="submit"
            variant="contained"
            disabled={saving || loading || !kycReady || products.length === 0 || !productId}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {saving ? "Submitting…" : mode === "BRANCH" ? "Submit for approval" : "Open account"}
          </MuiButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}
