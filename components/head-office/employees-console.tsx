"use client";

import { useState } from "react";
import { ArrowRightLeft, Plus } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { DEPARTMENTS_CATALOG } from "@/lib/bank-engine/catalog";
import type { BranchRecord, EmployeeRecord } from "@/lib/bank-engine/types";

const ROLE_OPTIONS = [
  "HOBankAdmin",
  "HOComplianceOfficer",
  "HOOpsManager",
  "HOAuditor",
  "BranchManager",
  "CustomerServiceOfficer",
  "Teller",
];

export function EmployeesConsole() {
  const { data, loading, mutate } = useSandboxData<{
    employees: EmployeeRecord[];
    branches: BranchRecord[];
  }>();
  const [showCreate, setShowCreate] = useState(false);
  const [transferEmpId, setTransferEmpId] = useState<string | null>(null);
  const [toBranchId, setToBranchId] = useState("");
  const [transferReason, setTransferReason] = useState("");

  const [empNo, setEmpNo] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [department, setDepartment] = useState(DEPARTMENTS_CATALOG[2].name);
  const [designation, setDesignation] = useState(DEPARTMENTS_CATALOG[2].designations[0]);
  const [roleCode, setRoleCode] = useState("CustomerServiceOfficer");
  const [branchId, setBranchId] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const selectedDept = DEPARTMENTS_CATALOG.find((d) => d.name === department) ?? DEPARTMENTS_CATALOG[0];

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await mutate(
      "ho.createEmployee",
      {
        employeeNo: empNo,
        fullName,
        email,
        mobile,
        department,
        designation,
        roleCode,
        branchId: branchId || data?.branches[0]?.id,
        password: loginPassword || undefined,
      },
      `Employee ${empNo.toUpperCase()} added`,
    );
    if (res.ok) {
      setShowCreate(false);
      setEmpNo("");
      setFullName("");
      setEmail("");
      setLoginPassword("");
    }
  }

  async function submitTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferEmpId) return;
    const res = await mutate(
      "ho.transferEmployee",
      { employeeId: transferEmpId, toBranchId, reason: transferReason },
      "Employee transferred; previous branch access revoked",
    );
    if (res.ok) {
      setTransferEmpId(null);
      setTransferReason("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          Role and designation are strictly decoupled. Designation alone never grants system permissions.
        </p>
        <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
          <Plus className="size-4" aria-hidden /> Add employee
        </Button>
      </div>

      {showCreate ? (
        <Card>
          <CardHeader title="Create employee identity" subtitle="All 13 departments and configurable designations supported" />
          <CardBody>
            <form onSubmit={submitCreate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Employee ID" htmlFor="eNo"><Input id="eNo" value={empNo} onChange={(e) => setEmpNo(e.target.value.toUpperCase())} placeholder="BSB-EMP-0210" required /></Field>
              <Field label="Full name" htmlFor="eName"><Input id="eName" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></Field>
              <Field label="Official email" htmlFor="eEmail"><Input id="eEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
              <Field label="Mobile" htmlFor="eMob"><Input id="eMob" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="98XXXXXXXX" required /></Field>
              <Field label="Department" htmlFor="eDept">
                <Select
                  id="eDept"
                  value={department}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDepartment(next);
                    const found = DEPARTMENTS_CATALOG.find((d) => d.name === next);
                    if (found) setDesignation(found.designations[0]);
                  }}
                >
                  {DEPARTMENTS_CATALOG.map((d) => (
                    <option key={d.name} value={d.name}>{d.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Designation" htmlFor="eDesig">
                <Select id="eDesig" value={designation} onChange={(e) => setDesignation(e.target.value)}>
                  {selectedDept.designations.map((des) => (
                    <option key={des} value={des}>{des}</option>
                  ))}
                </Select>
              </Field>
              <Field label="RBAC Role" htmlFor="eRole">
                <Select id="eRole" value={roleCode} onChange={(e) => setRoleCode(e.target.value)}>
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Branch" htmlFor="eBr">
                <Select id="eBr" value={branchId || data.branches[0]?.id} onChange={(e) => setBranchId(e.target.value)}>
                  {data.branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.branchCode})</option>
                  ))}
                </Select>
              </Field>
              <Field label="Initial Login Password" htmlFor="ePass" hint="Optional (min 8 chars) to enable /login/staff sign-in">
                <Input
                  id="ePass"
                  type="password"
                  minLength={8}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Min 8 characters"
                />
              </Field>
              <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
                <Button type="submit" size="sm">Create employee</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowCreate(false)}>Cancel</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      {transferEmpId ? (
        <Card>
          <CardHeader title="Transfer employee branch" subtitle="Previous branch access is immediately revoked upon transfer" />
          <CardBody>
            <form onSubmit={submitTransfer} className="grid gap-4 sm:grid-cols-3">
              <Field label="Destination branch" htmlFor="tBr">
                <Select id="tBr" value={toBranchId} onChange={(e) => setToBranchId(e.target.value)} required>
                  <option value="">Select branch…</option>
                  {data.branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.ifsc})</option>
                  ))}
                </Select>
              </Field>
              <Field label="Transfer reason" htmlFor="tReason">
                <Input id="tReason" value={transferReason} onChange={(e) => setTransferReason(e.target.value)} placeholder="Operational rotation" required />
              </Field>
              <div className="flex items-end gap-2">
                <Button type="submit" size="md">Confirm transfer</Button>
                <Button type="button" variant="ghost" size="md" onClick={() => setTransferEmpId(null)}>Cancel</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Employee directory" subtitle={`${data.employees.length} employees · signature serials tracked`} />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">Emp ID</th>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Department / Designation</th>
                <th className="px-5 py-3 font-medium">RBAC Role</th>
                <th className="px-5 py-3 font-medium">Branch</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Transfer</th>
              </tr>
            </thead>
            <tbody>
              {data.employees.map((e) => {
                const br = data.branches.find((b) => b.id === e.branchId);
                return (
                  <tr key={e.id} className="border-b border-line/70 last:border-0 hover:bg-surface2/40">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-ink">{e.employeeNo}</td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-ink">{e.fullName}</p>
                      <p className="font-mono text-[11px] text-muted">{e.signatureSerialNo}</p>
                    </td>
                    <td className="px-5 py-3">
                      <p className="text-xs text-ink">{e.designation}</p>
                      <p className="text-[11px] text-muted">{e.department}</p>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-brand">{e.roleCode}</td>
                    <td className="px-5 py-3 text-xs text-ink">
                      {br?.branchCode ?? "—"}
                      {e.transferHistory.length > 0 ? (
                        <span className="ml-1 text-[11px] text-muted">({e.transferHistory.length}x transferred)</span>
                      ) : null}
                    </td>
                    <td className="px-5 py-3"><StatusBadge status={e.status} /></td>
                    <td className="px-5 py-3 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setTransferEmpId(e.id);
                          setToBranchId("");
                        }}
                      >
                        <ArrowRightLeft className="size-3.5" aria-hidden /> Transfer
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
