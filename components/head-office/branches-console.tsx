"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatINR } from "@/lib/format";
import type { BankTenant, BranchRecord } from "@/lib/bank-engine/types";

export function BranchesConsole() {
  const { data, loading, mutate } = useSandboxData<{ tenant: BankTenant; branches: BranchRecord[] }>();
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [branchCode, setBranchCode] = useState("");
  const [prefix, setPrefix] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [micr, setMicr] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("Maharashtra");
  const [pinCode, setPinCode] = useState("");
  const [managerName, setManagerName] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const filtered = data.branches.filter(
    (b) =>
      search === "" ||
      b.name.toLowerCase().includes(search.toLowerCase()) ||
      b.ifsc.toLowerCase().includes(search.toLowerCase()) ||
      b.city.toLowerCase().includes(search.toLowerCase()),
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await mutate(
      "ho.createBranch",
      { branchCode, prefix, ifsc, micr, name, address, city, district, state, pinCode, managerName, contactPhone },
      `Branch ${ifsc.toUpperCase()} created`,
    );
    if (res.ok) {
      setShowForm(false);
      setBranchCode("");
      setPrefix("");
      setIfsc("");
      setName("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search IFSC, branch or city…" className="h-9 w-64" />
        <Button size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="size-4" aria-hidden /> Add branch
        </Button>
      </div>

      {showForm ? (
        <Card>
          <CardHeader
            title="Create branch with Indian IFSC"
            subtitle={`Format: ${data.tenant.ifscPrefix}0XXXXXX (11 characters, 5th char must be 0)`}
          />
          <CardBody>
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Branch code" htmlFor="bc"><Input id="bc" value={branchCode} onChange={(e) => setBranchCode(e.target.value.toUpperCase())} placeholder="B205" required /></Field>
              <Field label="Account prefix (3 digits)" htmlFor="bp"><Input id="bp" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="205" maxLength={3} required /></Field>
              <Field label="IFSC code" htmlFor="bi"><Input id="bi" value={ifsc} onChange={(e) => setIfsc(e.target.value.toUpperCase())} placeholder={`${data.tenant.ifscPrefix}0000205`} maxLength={11} required /></Field>
              <Field label="MICR code" htmlFor="bm"><Input id="bm" value={micr} onChange={(e) => setMicr(e.target.value)} placeholder="400999205" /></Field>
              <Field label="Branch name" htmlFor="bn"><Input id="bn" value={name} onChange={(e) => setName(e.target.value)} placeholder="Thane West Branch" required /></Field>
              <Field label="Address" htmlFor="ba"><Input id="ba" value={address} onChange={(e) => setAddress(e.target.value)} required /></Field>
              <Field label="City" htmlFor="bci"><Input id="bci" value={city} onChange={(e) => setCity(e.target.value)} required /></Field>
              <Field label="District" htmlFor="bd"><Input id="bd" value={district} onChange={(e) => setDistrict(e.target.value)} required /></Field>
              <Field label="State" htmlFor="bs"><Input id="bs" value={state} onChange={(e) => setState(e.target.value)} required /></Field>
              <Field label="PIN code" htmlFor="bpin"><Input id="bpin" value={pinCode} onChange={(e) => setPinCode(e.target.value)} maxLength={6} required /></Field>
              <Field label="Branch manager" htmlFor="bmg"><Input id="bmg" value={managerName} onChange={(e) => setManagerName(e.target.value)} required /></Field>
              <Field label="Contact phone" htmlFor="bph"><Input id="bph" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} required /></Field>
              <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                <Button type="submit" size="sm">Create branch</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Branch & IFSC directory" subtitle="Home-branch servicing and vault balances" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">Code</th>
                <th className="px-5 py-3 font-medium">IFSC</th>
                <th className="px-5 py-3 font-medium">Branch Name</th>
                <th className="px-5 py-3 font-medium">Location</th>
                <th className="px-5 py-3 font-medium">Manager</th>
                <th className="px-5 py-3 font-medium text-right">Vault Cash</th>
                <th className="px-5 py-3 font-medium">Day</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className="border-b border-line/70 last:border-0 hover:bg-surface2/40">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-ink">{b.branchCode}</td>
                  <td className="px-5 py-3 font-mono text-xs text-brand">{b.ifsc}</td>
                  <td className="px-5 py-3 text-ink">{b.name}</td>
                  <td className="px-5 py-3 text-xs text-muted">{b.city}, {b.state}</td>
                  <td className="px-5 py-3 text-xs text-ink">{b.managerName}</td>
                  <td className="px-5 py-3 text-right tabular text-xs text-ink">{formatINR(b.vaultBalancePaise)}</td>
                  <td className="px-5 py-3"><StatusBadge status={b.dayStatus} /></td>
                  <td className="px-5 py-3"><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
