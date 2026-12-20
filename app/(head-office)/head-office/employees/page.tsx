export const instant = false;

import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { SearchForm } from "@/components/ui/search-form";
import { listEmployees } from "@/lib/queries/overview";
import { maskEmail } from "@/lib/utils";

type Row = Record<string, unknown>;
const columns: Array<Column<Row>> = [
  { key: "no", header: "Employee no.", render: (row) => <span className="font-semibold">{String(row.employee_no)}</span> },
  { key: "name", header: "Name", render: (row) => String(row.display_name) },
  { key: "email", header: "Email", render: (row) => maskEmail(String(row.email)) },
  { key: "designation", header: "Designation", render: (row) => String(row.designation ?? "—") },
  { key: "branch", header: "Branch", render: (row) => String(row.branch ?? "—") },
  { key: "status", header: "Status", render: (row) => <StatusBadge status={String(row.status)} /> },
];

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requirePageSession("HEAD_OFFICE");
  const { q = "" } = await searchParams;
  let rows: Row[] = [];
  let dbError = false;
  try {
    rows = await listEmployees(session.tenantId!, q);
  } catch {
    dbError = true;
  }

  return (
    <PortalShell portal="HEAD_OFFICE" permission="tenant.employee.read" title="Employees" subtitle="Employee identity and assignment foundations">
      <Card>
        <CardHeader title="Employee directory" subtitle="Search by name, email or employee number" action={<SearchForm defaultValue={q} placeholder="Search employees" />} />
        {dbError ? <div className="p-5"><Alert tone="warning" title="Database not initialized">Run the migration and seed scripts first.</Alert></div> : <DataTable columns={columns} rows={rows} empty="No employees found." />}
      </Card>
    </PortalShell>
  );
}
