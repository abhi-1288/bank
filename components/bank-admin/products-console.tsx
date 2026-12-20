"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatINR, formatRateBps } from "@/lib/format";
import type { BankingProduct, ProductCategory } from "@/lib/bank-engine/types";

export function ProductsConsole() {
  const { data, loading, mutate } = useSandboxData<{ products: BankingProduct[] }>();
  const [category, setCategory] = useState<"ALL" | ProductCategory>("ALL");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [cat, setCat] = useState<ProductCategory>("DEPOSIT");
  const [productTypeCode, setProductTypeCode] = useState("01");
  const [ratePercent, setRatePercent] = useState("3.50");
  const [minBalance, setMinBalance] = useState("5000");
  const [fee, setFee] = useState("0");

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const filtered = data.products.filter(
    (p) =>
      (category === "ALL" || p.category === category) &&
      (search === "" ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.code.toLowerCase().includes(search.toLowerCase())),
  );

  async function submitProduct(e: React.FormEvent) {
    e.preventDefault();
    const res = await mutate(
      "bank.saveProduct",
      { code, name, category: cat, productTypeCode, ratePercent, minBalance, fee, status: "ACTIVE" },
      `Product ${code.toUpperCase()} saved & versioned`,
    );
    if (res.ok) {
      setShowForm(false);
      setCode("");
      setName("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-surface2 p-1">
          {(["ALL", "DEPOSIT", "LENDING", "CARD", "OTHER"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setCategory(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                category === tab ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
              }`}
            >
              {tab === "ALL" ? `All (${data.products.length})` : tab}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products…"
            className="h-9 w-48"
          />
          <Button size="sm" onClick={() => setShowForm((v) => !v)}>
            <Plus className="size-4" aria-hidden /> Add / update product
          </Button>
        </div>
      </div>

      {showForm ? (
        <Card>
          <CardHeader title="Create or version banking product" subtitle="Changes increment product version and write an immutable audit entry" />
          <CardBody>
            <form onSubmit={submitProduct} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Product code" htmlFor="pCode">
                <Input id="pCode" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SAV-PRO" required />
              </Field>
              <Field label="Product name" htmlFor="pName">
                <Input id="pName" value={name} onChange={(e) => setName(e.target.value)} placeholder="Savings Pro Account" required />
              </Field>
              <Field label="Category" htmlFor="pCat">
                <Select id="pCat" value={cat} onChange={(e) => setCat(e.target.value as ProductCategory)}>
                  <option value="DEPOSIT">Deposit</option>
                  <option value="LENDING">Lending</option>
                  <option value="CARD">Card</option>
                  <option value="OTHER">Other</option>
                </Select>
              </Field>
              <Field label="Numbering code (01-09)" htmlFor="pType">
                <Input id="pType" value={productTypeCode} onChange={(e) => setProductTypeCode(e.target.value)} maxLength={2} required />
              </Field>
              <Field label="Interest rate (% p.a.)" htmlFor="pRate">
                <Input id="pRate" type="number" step="0.05" value={ratePercent} onChange={(e) => setRatePercent(e.target.value)} />
              </Field>
              <Field label="Min balance / amount (₹)" htmlFor="pMin">
                <Input id="pMin" type="number" value={minBalance} onChange={(e) => setMinBalance(e.target.value)} />
              </Field>
              <Field label="Annual / processing fee (₹)" htmlFor="pFee">
                <Input id="pFee" type="number" value={fee} onChange={(e) => setFee(e.target.value)} />
              </Field>
              <div className="flex items-end gap-2">
                <Button type="submit" size="md">Save version</Button>
                <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Configured products" subtitle="Deposit, lending, card, locker, demat, insurance, mutual fund, pension, forex & trade finance" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">Code</th>
                <th className="px-5 py-3 font-medium">Product</th>
                <th className="px-5 py-3 font-medium">Category</th>
                <th className="px-5 py-3 font-medium text-right">Interest Rate</th>
                <th className="px-5 py-3 font-medium text-right">Min Balance</th>
                <th className="px-5 py-3 font-medium text-right">Fee</th>
                <th className="px-5 py-3 font-medium">Ver.</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="border-b border-line/70 last:border-0 hover:bg-surface2/40">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-ink">{p.code}</td>
                  <td className="px-5 py-3 text-ink">{p.name}</td>
                  <td className="px-5 py-3 text-xs text-muted">{p.category} · #{p.productTypeCode}</td>
                  <td className="px-5 py-3 text-right tabular text-xs text-ink">
                    {p.interestRateBps > 0 ? formatRateBps(p.interestRateBps) : "—"}
                  </td>
                  <td className="px-5 py-3 text-right tabular text-xs text-ink">
                    {p.minBalancePaise > 0 ? formatINR(p.minBalancePaise) : "₹0.00"}
                  </td>
                  <td className="px-5 py-3 text-right tabular text-xs text-muted">
                    {formatINR(p.feePaise)}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-muted">v{p.version}</td>
                  <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
