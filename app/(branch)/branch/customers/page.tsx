export const instant = false;

import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { SearchForm } from "@/components/ui/search-form";
import { getMyBranchId, listCustomers } from "@/lib/queries/overview";

type Row = Record<string, unknown>;
const columns: Array<Column<Row>> = [
  { key: "no", header: "Customer no.", render: (row) => <span className="font-semibold">{String(row.customer_no)}</span> },
  { key: "name", header: "Name", render: (row) => String(row.full_name) },
  { key: "type", header: "Type", render: (row) => String(row.customer_type) },
  { key: "branch", header: "Branch", render: (row) => String(row.branch ?? "—") },
  { key: "status", header: "Status", render: (row) => <StatusBadge status={String(row.status)} /> },
  { key: "synthetic", header: "Data", render: (row) => row.is_synthetic ? <BadgeSynthetic /> : "—" },
];

function BadgeSynthetic() {
  return <span className="rounded-full bg-warning/10 px-2 py-0.5 text-[10px] font-semibold text-warning">SYNTHETIC</span>;
}

export default async function BranchCustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requirePageSession("BRANCH");
  const { q = "" } = await searchParams;
  let rows: Row[] = [];
  let dbError = false;
  try {
    const branchId = await getMyBranchId(session.tenantId!, session.userId!);
    rows = await listCustomers(session.tenantId!, q, branchId ?? "00000000-0000-0000-0000-000000000000");
  } catch {
    dbError = true;
  }

  return (
    <PortalShell portal="BRANCH" permission="tenant.customer.read" title="Customers" subtitle="Visible only within your assigned branch">
      <Card>
        <CardHeader title="Customer directory" subtitle="Synthetic identities · masked in production by policy" action={<SearchForm defaultValue={q} placeholder="Search customers" />} />
        {dbError ? <div className="p-5"><Alert tone="warning" title="Database not initialized">Run the migration and seed scripts first.</Alert></div> : <DataTable columns={columns} rows={rows} empty="No customers in your branch." />}
      </Card>
    </PortalShell>
  );
}
