export const instant = false;

import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { SearchForm } from "@/components/ui/search-form";
import { listBranches } from "@/lib/queries/overview";

type Row = Record<string, unknown>;
const columns: Array<Column<Row>> = [
  { key: "code", header: "Code", render: (row) => <span className="font-semibold">{String(row.branch_code)}</span> },
  { key: "name", header: "Branch", render: (row) => String(row.name) },
  { key: "city", header: "City", render: (row) => String(row.city) },
  { key: "status", header: "Status", render: (row) => <StatusBadge status={String(row.status)} /> },
];

export default async function BranchesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requirePageSession("HEAD_OFFICE");
  const { q = "" } = await searchParams;
  let rows: Row[] = [];
  let dbError = false;
  try {
    rows = await listBranches(session.tenantId!, q);
  } catch {
    dbError = true;
  }

  return (
    <PortalShell portal="HEAD_OFFICE" permission="tenant.branch.read" title="Branches" subtitle="Branch master for this tenant">
      <Card>
        <CardHeader title="Branch directory" subtitle="Synthetic development records only" action={<SearchForm defaultValue={q} placeholder="Search branch or code" />} />
        {dbError ? <div className="p-5"><Alert tone="warning" title="Database not initialized">Run the migration and seed scripts first.</Alert></div> : <DataTable columns={columns} rows={rows} empty="No branches found." />}
      </Card>
    </PortalShell>
  );
}
