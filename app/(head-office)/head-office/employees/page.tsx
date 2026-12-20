export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { EmployeesConsole } from "@/components/head-office/employees-console";

export default async function HeadOfficeEmployeesPage() {
  return (
    <PortalShell
      portal="HEAD_OFFICE"
      permission="tenant.employee.read"
      title="Employees"
      subtitle="13 departments, Indian bank designations, onboarding, and branch transfers"
    >
      <EmployeesConsole />
    </PortalShell>
  );
}
