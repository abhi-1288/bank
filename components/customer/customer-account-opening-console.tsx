"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, ShieldAlert, Wallet } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { formatINR, formatRateBps } from "@/lib/format";

interface CustomerAccountOptions {
  customer: {
    customerNo: string;
    fullName: string;
    kycApproved: boolean;
    kycStatus: string | null;
  } | null;
  products: Array<{
    id: string;
    code: string;
    name: string;
    minBalancePaise: number;
    interestRateBps: number;
  }>;
}

const MINIMUM_OPENING_RUPEES = 500;

export function CustomerAccountOpeningConsole() {
  const { data, loading, refreshing, error, refresh, mutate } =
    usePortalData<CustomerAccountOptions>("/api/v1/customer/accounts");
  const [productId, setProductId] = useState("");
  const [openingDeposit, setOpeningDeposit] = useState(String(MINIMUM_OPENING_RUPEES));
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedProductId = productId || data?.products[0]?.id || "";
  const selectedProduct = data?.products.find((product) => product.id === selectedProductId);
  const minimumOpeningRupees = Math.max(
    MINIMUM_OPENING_RUPEES,
    (selectedProduct?.minBalancePaise ?? 0) / 100,
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProduct || !data?.customer?.kycApproved) return;

    const amount = Number(openingDeposit || minimumOpeningRupees);
    if (!Number.isFinite(amount) || amount < minimumOpeningRupees) {
      setFormError(`Minimum opening deposit is ${formatINR(minimumOpeningRupees * 100)}.`);
      return;
    }

    setFormError(null);
    setSubmitted(false);
    setSaving(true);
    const result = await mutate<{
      account?: { accountNumber: string; status: string; approvalId: string | null };
    }>(
      "/api/v1/customer/accounts",
      {
        method: "POST",
        body: {
          productId: selectedProduct.id,
          openingDepositRupees: amount,
          submitForApproval: true,
        },
      },
    );
    if (result.ok) {
      setSubmitted(true);
    } else {
      setFormError(result.error);
    }
    setSaving(false);
  }

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={5} />;
  if (error || !data) {
    return (
      <PortalErrorState
        error={error ?? { message: "No response received.", status: 500, code: "EMPTY_RESPONSE", kind: "error" }}
        onRetry={() => void refresh()}
      />
    );
  }

  return (
    <Card>
      <CardHeader
        title="Request a bank account"
        subtitle="Apply for an additional savings or current account. Your branch will review it before activation."
      />
      <CardBody>
        {submitted ? (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm" role="status">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold text-ink">Account request submitted</p>
              <p className="mt-1 text-xs text-muted">
                Your request is pending branch approval. The account will appear in your overview once it is approved.
              </p>
            </div>
          </div>
        ) : null}

        {!data.customer?.kycApproved ? (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm" role="alert">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold text-ink">KYC approval required</p>
              <p className="mt-1 text-xs text-muted">
                Your branch must verify your customer profile before you can request another account.
              </p>
            </div>
          </div>
        ) : null}

        {formError ? (
          <p className="mb-5 rounded-lg border border-danger/30 bg-danger/5 p-3 text-xs text-danger" role="alert">
            {formError}
          </p>
        ) : null}

        {data.products.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line p-5 text-sm text-muted">
            No active savings or current account products are available. Please contact your branch.
          </p>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="grid gap-4 sm:max-w-xl">
            <Field label="Account product" htmlFor="customer-account-product">
              <Select
                id="customer-account-product"
                required
                value={selectedProductId}
                onChange={(event) => {
                  setProductId(event.target.value);
                  setSubmitted(false);
                  const product = data.products.find((item) => item.id === event.target.value);
                  if (product) {
                    setOpeningDeposit(
                      String(Math.max(MINIMUM_OPENING_RUPEES, product.minBalancePaise / 100)),
                    );
                  }
                }}
                disabled={saving}
              >
                {data.products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} · {formatRateBps(product.interestRateBps)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Opening deposit (INR)"
              htmlFor="customer-account-opening-deposit"
              hint={`Minimum ${formatINR(minimumOpeningRupees * 100)}. Your request will be reviewed by your branch.`}
            >
              <Input
                id="customer-account-opening-deposit"
                type="number"
                min={minimumOpeningRupees}
                step="0.01"
                required
                value={openingDeposit || String(minimumOpeningRupees)}
                onChange={(event) => setOpeningDeposit(event.target.value)}
                disabled={saving}
              />
            </Field>
            <Button
              type="submit"
              disabled={
                saving ||
                refreshing ||
                !data.customer?.kycApproved ||
                !selectedProduct
              }
            >
              <Wallet className="size-4" />
              {saving ? "Submitting request…" : "Submit account request"}
            </Button>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
