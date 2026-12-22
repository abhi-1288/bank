import Link from "next/link";
import { ArrowLeft, Clock3, Database } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { formatINR, formatRateBps } from "@/lib/format";

interface ProductRow {
  id: string;
  code: string;
  productTypeCode: string;
  name: string;
  category: string;
  interestRateBps: number;
  minBalancePaise: number;
  feePaise: number;
  version: number;
  status: string;
}

export function ProductsConsole({ products }: { products: ProductRow[] }) {
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-warning/25 bg-warning/10 px-4 py-3">
        <Clock3 className="mt-0.5 size-4 shrink-0 text-warning" />
        <p className="text-sm text-ink">
          <strong>Phase C — product management not yet implemented.</strong> The catalog below is read directly from the bank&apos;s PostgreSQL
          <code className="mx-1 font-mono text-xs">banking_products</code> table created during bank setup. Creating, versioning, and retiring products is scheduled for Phase C; no write controls are shown.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Configured banking products"
          subtitle={`${products.length} live product rows · seeded during bank setup`}
          action={<span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted"><Database className="size-3.5" /> POSTGRESQL</span>}
        />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-surface2/60 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th className="px-5 py-3">Code</th>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3 text-right">Interest Rate</th>
                <th className="px-5 py-3 text-right">Min Balance</th>
                <th className="px-5 py-3 text-right">Fee</th>
                <th className="px-5 py-3">Ver.</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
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
                  <td className="px-5 py-3 text-right tabular text-xs text-muted">{formatINR(p.feePaise)}</td>
                  <td className="px-5 py-3 font-mono text-xs text-muted">v{p.version}</td>
                  <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Link href="/bank-admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
        <ArrowLeft className="size-3.5" /> Return to Bank Admin overview
      </Link>
    </div>
  );
}
