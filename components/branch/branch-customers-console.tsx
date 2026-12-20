"use client";

import { useState, type FormEvent } from "react";
import { Check, Copy, Eye, EyeOff, Search, UserPlus } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatINR } from "@/lib/format";
import type { BankAccount, BankingProduct, BranchRecord, CustomerRecord, CustomerType } from "@/lib/bank-engine/types";

interface BranchCustomersSnapshot {
  branchScopeId: string | null;
  branches: BranchRecord[];
  customers: CustomerRecord[];
  accounts: BankAccount[];
  products: BankingProduct[];
}

const CUSTOMER_TYPES: CustomerType[] = [
  "INDIVIDUAL",
  "JOINT",
  "BUSINESS",
  "CORPORATE",
  "PARTNERSHIP",
  "TRUST",
  "MINOR",
  "NRI",
];

export function BranchCustomersConsole() {
  const { data, loading, mutate } = useSandboxData<BranchCustomersSnapshot>();
  const [query, setQuery] = useState("");
  const [ifscSearch, setIfscSearch] = useState("");
  const [accSearch, setAccSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [fullName, setFullName] = useState("");
  const [customerType, setCustomerType] = useState<CustomerType>("INDIVIDUAL");
  const [dob, setDob] = useState("1992-05-14");
  const [gender, setGender] = useState("Female");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [occupation, setOccupation] = useState("Salaried");
  const [panNumber, setPanNumber] = useState("");
  const [nomineeName, setNomineeName] = useState("");
  const [nomineeRelation, setNomineeRelation] = useState("Spouse");
  const [productId, setProductId] = useState("");
  const [customerPassword, setCustomerPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [createdAccount, setCreatedAccount] = useState<{
    fullName: string;
    accountNumber: string;
    ifsc: string;
    loginEnabled: boolean;
  } | null>(null);
  const [copiedAcc, setCopiedAcc] = useState(false);

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const depositProducts = data.products.filter((p) => p.category === "DEPOSIT" && p.status === "ACTIVE");
  const selectedProductId = productId || depositProducts[0]?.id || "";

  const accountByCustomer = new Map<string, BankAccount[]>();
  for (const acc of data.accounts) {
    const list = accountByCustomer.get(acc.customerId) ?? [];
    list.push(acc);
    accountByCustomer.set(acc.customerId, list);
  }

  const filteredCustomers = data.customers.filter((c) => {
    const q = query.trim().toLowerCase();
    const matchesQ =
      !q ||
      c.fullName.toLowerCase().includes(q) ||
      c.customerNo.toLowerCase().includes(q) ||
      c.mobile.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q);
    const accs = accountByCustomer.get(c.id) ?? [];
    const matchesIfsc = !ifscSearch.trim() || accs.some((a) => a.ifsc.toLowerCase().includes(ifscSearch.trim().toLowerCase()));
    const matchesAcc =
      !accSearch.trim() || accs.some((a) => a.accountNumber.toLowerCase().includes(accSearch.trim().toLowerCase()));
    return matchesQ && matchesIfsc && matchesAcc;
  });

  async function handleOnboard(e: FormEvent) {
    e.preventDefault();
    setCreatedAccount(null);
    const res = await mutate(
      "branch.onboardCustomer",
      {
        branchId: data?.branchScopeId ?? data?.branches[0]?.id,
        fullName,
        customerType,
        dob,
        gender,
        mobile,
        email,
        address,
        occupation,
        panNumber,
        nomineeName,
        nomineeRelation,
        productId: selectedProductId,
        password: customerPassword.trim() || undefined,
      },
      "Onboarding submitted to maker-checker queue",
    );
    if (res.ok) {
      const payload = res.data as {
        customer?: { fullName?: string };
        account?: { accountNumber?: string; ifsc?: string };
        loginEnabled?: boolean;
      };
      if (payload?.account?.accountNumber) {
        setCreatedAccount({
          fullName: payload.customer?.fullName ?? fullName,
          accountNumber: payload.account.accountNumber,
          ifsc: payload.account.ifsc ?? "",
          loginEnabled: Boolean(payload.loginEnabled),
        });
      }
      setFullName("");
      setMobile("");
      setEmail("");
      setAddress("");
      setPanNumber("");
      setNomineeName("");
      setCustomerPassword("");
      setShowForm(false);
    }
  }

  async function copyAccountNumber(accNo: string) {
    try {
      await navigator.clipboard.writeText(accNo);
      setCopiedAcc(true);
      setTimeout(() => setCopiedAcc(false), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, CIF, mobile, email…"
              className="h-10 w-56 pl-9"
            />
          </div>
          <Input
            value={ifscSearch}
            onChange={(e) => setIfscSearch(e.target.value.toUpperCase())}
            placeholder="Filter IFSC…"
            className="h-10 w-36 font-mono text-xs"
          />
          <Input
            value={accSearch}
            onChange={(e) => setAccSearch(e.target.value)}
            placeholder="Account number…"
            className="h-10 w-44 font-mono text-xs"
          />
        </div>
        <Button onClick={() => setShowForm((s) => !s)}>
          <UserPlus className="size-4" />
          {showForm ? "Close Form" : "New Customer & Account"}
        </Button>
      </div>

      {createdAccount ? (
        <Alert tone="success" title={`Account created for ${createdAccount.fullName}`}>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
            <span>
              Account Number:{" "}
              <strong className="font-mono">{createdAccount.accountNumber}</strong>
            </span>
            {createdAccount.ifsc ? (
              <span>
                IFSC: <strong className="font-mono">{createdAccount.ifsc}</strong>
              </span>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => copyAccountNumber(createdAccount.accountNumber)}
            >
              {copiedAcc ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copiedAcc ? "Copied" : "Copy Account No."}
            </Button>
          </div>
          <p className="mt-1.5 text-xs">
            {createdAccount.loginEnabled
              ? "Customer login password has been set. Share the Bank Code, Branch, Bank Secret Code, Account Number, and password with the customer to sign in at Customer Banking Login."
              : "No login password was set during onboarding, so online customer login is disabled for this account until a password is assigned."}
          </p>
        </Alert>
      ) : null}

      {showForm ? (
        <Card>
          <CardHeader
            title="Customer onboarding & account opening request"
            subtitle="Creates a pending customer/account and routes to checker approval — maker cannot self-activate"
          />
          <CardBody className="space-y-4">
            <Alert tone="info" title="Maker-checker control">
              New accounts are generated using the bank&apos;s configurable numbering prefix and remain PENDING_APPROVAL until verified by a separate checker.
            </Alert>
            <form onSubmit={handleOnboard} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Full Name / Entity Name">
                <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Kavita Nair" />
              </Field>
              <Field label="Customer Type">
                <Select value={customerType} onChange={(e) => setCustomerType(e.target.value as CustomerType)}>
                  {CUSTOMER_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Date of Birth / Incorporation">
                <Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
              </Field>
              <Field label="Gender / Constitution">
                <Select value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option>Female</option>
                  <option>Male</option>
                  <option>Non-binary</option>
                  <option>Entity</option>
                  <option>Not specified</option>
                </Select>
              </Field>
              <Field label="Mobile Number">
                <Input required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+91 98XXXXXX10" />
              </Field>
              <Field label="Email Address">
                <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.test" />
              </Field>
              <Field label="Residential / Registered Address" className="sm:col-span-2">
                <Input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Flat, street, locality, city, PIN" />
              </Field>
              <Field label="Occupation / Sector">
                <Input value={occupation} onChange={(e) => setOccupation(e.target.value)} />
              </Field>
              <Field label="PAN (stored masked)">
                <Input required value={panNumber} onChange={(e) => setPanNumber(e.target.value.toUpperCase())} placeholder="ABCDE1234F" className="font-mono" />
              </Field>
              <Field label="Nominee Name">
                <Input value={nomineeName} onChange={(e) => setNomineeName(e.target.value)} placeholder="Optional nominee" />
              </Field>
              <Field label="Nominee Relationship">
                <Input value={nomineeRelation} onChange={(e) => setNomineeRelation(e.target.value)} placeholder="Spouse / Parent" />
              </Field>
              <Field label="Deposit Product" className="sm:col-span-2">
                <Select value={selectedProductId} onChange={(e) => setProductId(e.target.value)}>
                  {depositProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code}) — {(p.interestRateBps / 100).toFixed(2)}% p.a.
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Initial Customer Login Password"
                hint="Min 8 characters — lets the customer sign in with their Account Number."
              >
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={customerPassword}
                    onChange={(e) => setCustomerPassword(e.target.value)}
                    placeholder="Set login password"
                    minLength={8}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-3 text-muted hover:text-ink"
                    aria-label={showPassword ? "Hide customer password" : "Show customer password"}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
              <div className="flex items-end sm:col-span-2 lg:col-span-3">
                <Button type="submit" className="w-full sm:w-auto">Submit for Approval</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Branch customer directory"
          subtitle={`${filteredCustomers.length} customer record(s) visible within your branch scope`}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">CIF / Name</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">KYC / PAN</th>
                <th className="px-4 py-3">Signature Ref</th>
                <th className="px-4 py-3">Accounts (IFSC)</th>
                <th className="px-4 py-3 text-right">Total Balance</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredCustomers.map((c) => {
                const accs = accountByCustomer.get(c.id) ?? [];
                const totalBal = accs.reduce((s, a) => s + a.ledgerBalancePaise, 0);
                return (
                  <tr key={c.id} className="hover:bg-surface2/40">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-ink">{c.fullName}</p>
                      <p className="font-mono text-xs text-muted">{c.customerNo} · {c.mobile}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">{c.customerType}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={c.kycStatus} />
                      <p className="mt-0.5 font-mono text-[11px] text-muted">{c.panMasked}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted">{c.signatureSerialNo}</td>
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        {accs.map((a) => (
                          <div key={a.id} className="text-xs">
                            <span className="font-mono font-semibold text-ink">{a.accountNumber}</span>
                            <span className="ml-1.5 font-mono text-muted">{a.ifsc}</span>
                          </div>
                        ))}
                        {accs.length === 0 ? <span className="text-xs text-muted">—</span> : null}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular text-sm font-semibold text-ink">
                      {formatINR(totalBal)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={c.status} />
                    </td>
                  </tr>
                );
              })}
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-muted">
                    No customers match the current search filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
