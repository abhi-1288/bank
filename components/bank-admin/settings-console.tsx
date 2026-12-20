"use client";

import { useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import type { ApprovalWorkflowRule, BankTenant } from "@/lib/bank-engine/types";

export function BankSettingsConsole() {
  const { data, loading, mutate } = useSandboxData<{
    tenant: BankTenant;
    workflowRules: ApprovalWorkflowRule[];
  }>();
  const [branchPrefixDigits, setBranchPrefixDigits] = useState(3);
  const [productCodeDigits, setProductCodeDigits] = useState(2);
  const [internalPrefix, setInternalPrefix] = useState("00");
  const [sequenceDigits, setSequenceDigits] = useState(6);

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const preview = `${"056".padStart(branchPrefixDigits, "0")}${"01".padStart(productCodeDigits, "0")}${internalPrefix}${"564".padStart(sequenceDigits, "0")}`;

  async function saveNumbering(e: React.FormEvent) {
    e.preventDefault();
    await mutate(
      "bank.updateNumbering",
      { branchPrefixDigits, productCodeDigits, internalPrefix, sequenceDigits },
      "Account numbering format updated",
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Configurable account-number generation engine"
          subtitle={`Active version v${data.tenant.numberingFormat.version} · stored as string preserving leading zeros`}
        />
        <CardBody>
          <form onSubmit={saveNumbering} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Branch prefix digits" htmlFor="brDig">
              <Input id="brDig" type="number" min={2} max={5} value={branchPrefixDigits} onChange={(e) => setBranchPrefixDigits(Number(e.target.value))} />
            </Field>
            <Field label="Product code digits" htmlFor="prDig">
              <Input id="prDig" type="number" min={2} max={4} value={productCodeDigits} onChange={(e) => setProductCodeDigits(Number(e.target.value))} />
            </Field>
            <Field label="Internal digits" htmlFor="intPref">
              <Input id="intPref" value={internalPrefix} onChange={(e) => setInternalPrefix(e.target.value.replace(/\D/g, "").slice(0, 4))} />
            </Field>
            <Field label="Sequence digits" htmlFor="seqDig">
              <Input id="seqDig" type="number" min={4} max={10} value={sequenceDigits} onChange={(e) => setSequenceDigits(Number(e.target.value))} />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4 sm:col-span-2 lg:col-span-4">
              <div>
                <p className="text-xs text-muted">Sample generated account number</p>
                <p className="mt-1 font-mono text-lg font-semibold tracking-wider text-ink">{preview}</p>
              </div>
              <Button type="submit" size="sm">Save format version</Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Maker-checker approval workflow rules"
          subtitle="Configure levels, SLA hours, and enable/disable per banking operation"
        />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">Action Type</th>
                <th className="px-5 py-3 font-medium">Checker Role</th>
                <th className="px-5 py-3 font-medium text-right">Levels</th>
                <th className="px-5 py-3 font-medium text-right">SLA (hrs)</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Toggle</th>
              </tr>
            </thead>
            <tbody>
              {data.workflowRules.map((w) => (
                <tr key={w.id} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-ink">{w.actionType}</td>
                  <td className="px-5 py-3 text-xs text-muted">{w.checkerRole}</td>
                  <td className="px-5 py-3 text-right tabular text-xs text-ink">{w.levelsRequired}</td>
                  <td className="px-5 py-3 text-right tabular text-xs text-ink">{w.slaHours}h</td>
                  <td className="px-5 py-3"><StatusBadge status={w.enabled ? "ACTIVE" : "SUSPENDED"} /></td>
                  <td className="px-5 py-3 text-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        mutate(
                          "bank.updateWorkflowRule",
                          { id: w.id, enabled: !w.enabled },
                          `${w.actionType} ${w.enabled ? "disabled" : "enabled"}`,
                        )
                      }
                    >
                      {w.enabled ? "Disable" : "Enable"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
