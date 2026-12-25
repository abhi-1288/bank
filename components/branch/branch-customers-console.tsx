"use client";

import { useMemo, useState } from "react";
import { RefreshCw, Search, Users } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
<<<<<<< HEAD
import { Alert } from "@/components/ui/feedback";
import { useBranchCustomersData } from "@/components/banking/use-branch-data";
import { CustomerAvatar, SignaturePreview } from "@/components/banking/visual-assets";
import { formatINR, formatShortDate } from "@/lib/format";
import type {
  BankAccount,
  BankingProduct,
  BranchRecord,
  CustomerRecord,
  CustomerType,
} from "@/lib/bank-engine/types";
=======
import { formatDateTime } from "@/lib/format";

interface BranchCustomer {
  customer_id: string;
  customer_no: string;
  full_name: string;
  customer_type?: string | null;
  status: string;
  email?: string | null;
  mobile?: string | null;
  branch?: string | null;
  branch_ifsc?: string | null;
  created_at?: string | null;
}
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6

export function BranchCustomersConsole() {
<<<<<<< HEAD
  const { data, loading, error, refresh } = useBranchCustomersData();
=======
  const { data, loading, refreshing, error, refresh } = usePortalData<{ items: BranchCustomer[] }>(
    "/api/branch/customers?limit=100",
  );
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filtered = useMemo(
    () =>
      (data?.items ?? []).filter((c) => {
        if (statusFilter && c.status !== statusFilter) return false;
        if (!query) return true;
        return `${c.full_name} ${c.customer_no} ${c.email ?? ""} ${c.branch_ifsc ?? ""}`
          .toLowerCase()
          .includes(query.toLowerCase());
      }),
    [data, query, statusFilter],
  );

<<<<<<< HEAD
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
    await refresh();
    setCreatedAccount({
      fullName: fullName,
      accountNumber: "",
      ifsc: "",
      loginEnabled: false,
    });
    setFullName("");
    setMobile("");
    setEmail("");
    setAddress("");
    setPanNumber("");
    setNomineeName("");
    setCustomerPassword("");
    setShowForm(false);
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
        <Button onClick={() => setShowForm((s) => !s)}>UserPlus</Button>
      </div>

      {createdAccount ? (
        <Alert tone="success" title={`Account created for ${createdAccount.fullName}`}>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
            <span>Account Number: { " "}{ <strong className="font-mono">{ createdAccount.accountNumber }</strong> }</span>
            { createdAccount.ifsc ? ( <span> IFSC: <strong className="font-mono">{ createdAccount.ifsc }</strong> </span> ) : null }
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => copyAccountNumber(createdAccount.accountNumber)}
            >{ copiedAcc ? <Check className="size-3.5" /> : <Copy className="size-3.5" /> }</Button>
            {copiedAcc ? "Copied" : "Copy Account No."}
          </div>
          <p className="mt-1.5 text-xs">
            { createdAccount.loginEnabled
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
              New accounts are generated using the bank's configurable numbering prefix and remain PENDING_APPROVAL until verified by a separate checker.
            </Alert>
            <form onSubmit={handleOnboard} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Full Name / Entity Name">
                <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Kavita Nair" />
              </Field>
              <Field label="Customer Type">
                <Select value={customerType} onChange={(e) => setCustomerType(e.target.value as CustomerType)}>
                  {CUSTOMER_TYPES.map((t) => ( <option key={t} value={t}>{t}</option> ))}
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
                  {depositProducts.map((p) => ( <option key={p.id} value={p.id}> {p.name} ({p.code}) — {(p.interestRateBps / 100).toFixed(2)}% p.a. </option> ))}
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
                      <div className="flex items-center gap-3">
                        <CustomerAvatar name={c.fullName} size={36} />
                        <div>
                          <p className="font-semibold text-ink">{c.fullName}</p>
                          <p className="font-mono text-xs text-muted">{c.customerNo} · {c.mobile}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">{c.customerType}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={c.kycStatus} />
                      <p className="mt-0.5 font-mono text-[11px] text-muted">{c.panMasked}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted">{c.signatureSerialNo}</td>
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        {accs.map((a) => ( <div key={a.id} className="text-xs"> <span className="font-mono font-semibold text-ink">{ a.accountNumber }</span> <span className="ml-1.5 font-mono text-muted">{ a.ifsc }</span> </div> ))}
                        {accs.length === 0 ? <span className="text-xs text-muted">—</span> : null}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular text-sm font-semibold text-ink">
                      {formatINR(totalBal)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={c.status} />
                        <Button size="sm" variant="ghost" onClick={() => { setSelectedCustomer(c); setProfileTab("OVERVIEW"); }} >VisibilityRounded</Button>
                      </div>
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

      {/* Customer 360° Profile Dialog */}
      <Dialog open={Boolean(selectedCustomer)} onClose={() => setSelectedCustomer(null)} maxWidth="md" fullWidth>
        {selectedCustomer ? (
          <>
            <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, pb: 1 }}>
              <div className="flex items-center gap-3.5">
                <CustomerAvatar name={selectedCustomer.fullName} size={50} />
                <div>
                  <p className="text-lg font-bold text-ink">{ selectedCustomer.fullName }</p>
                  <p className="font-mono text-xs text-muted">
                    { selectedCustomer.customerNo } · { selectedCustomer.customerType } · Since { formatShortDate( selectedCustomer.createdAt ) }
                  </p>
                </div>
              </div>
              <IconButton onClick={() => setSelectedCustomer(null)} aria-label="Close customer profile">
                <CloseRounded />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Tabs value={ profileTab } onChange={( _, v ) => setProfileTab( v )} sx={{ borderBottom: 1, borderColor: "divider", mb: 2.5 }}>
                <Tab value="OVERVIEW" label="Overview & KYC" />
                <Tab value="ACCOUNTS" label={` Accounts (${ (accountByCustomer.get( selectedCustomer.id ) ?? []).length})`} /> 
                <Tab value="SIGNATURE" label="Signature" />
                <Tab value="NOMINEE" label="Nominee" />
              </Tabs>

              { profileTab === "OVERVIEW" ? ( <div className="grid gap-3 sm:grid-cols-2 text-sm"> <div className="rounded-xl bg-surface2/55 p-3.5"> <p className="text-[11px] font-semibold uppercase text-muted">Mobile & Email</p> <p className="mt-1 font-medium text-ink">{ selectedCustomer.mobile }</p> <p className="text-xs text-muted">{ selectedCustomer.email || "—" }</p> </div> <div className="rounded-xl bg-surface2/55 p-3.5"> <p className="text-[11px] font-semibold uppercase text-muted">KYC & Risk Class</p> <div className="mt-1 flex items-center gap-2"> <StatusBadge status={ selectedCustomer.kycStatus } /> <span className="font-mono text-xs text-muted">{ selectedCustomer.panMasked }</span> </div> </div> <div className="rounded-xl bg-surface2/55 p-3.5 sm:col-span-2"> <p className="text-[11px] font-semibold uppercase text-muted">Residential Address</p> <p className="mt-1 text-ink">{ selectedCustomer.address }</p> </div> <div className="rounded-xl bg-surface2/55 p-3.5"> <p className="text-[11px] font-semibold uppercase text-muted">Occupation</p> <p className="mt-1 text-ink">{ selectedCustomer.occupation || "—" }</p> </div> <div className="rounded-xl bg-surface2/55 p-3.5"> <p className="text-[11px] font-semibold uppercase text-muted">Customer Status</p> <div className="mt-1"> <StatusBadge status={ selectedCustomer.status } /> </div> </div> </div> ) : null}

              { profileTab === "ACCOUNTS" ? ( <div className="space-y-3"> {(accountByCustomer.get( selectedCustomer.id ) ?? []).map(( acc ) => ( <div key={ acc.id } className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4"> <div> <p className="text-xs font-semibold text-muted">{ acc.productName }</p> <p className="font-mono text-sm font-bold text-ink">{ acc.accountNumber }</p> <p className="font-mono text-[11px] text-muted">IFSC: { acc.ifsc }</p> </div> <div className="text-right"> <p className="font-mono text-base font-bold text-ink tabular">{ formatINR( acc.ledgerBalancePaise )}</p> <StatusBadge status={ acc.status } /></div> </div> ))} {(accountByCustomer.get( selectedCustomer.id ) ?? []).length === 0 ? ( <p className="py-6 text-center text-sm text-muted">No accounts linked yet.</p> ) : null} </div> ) : null}

              { profileTab === "SIGNATURE" ? ( <SignaturePreview holderName={ selectedCustomer.fullName } serialNo={ selectedCustomer.signatureSerialNo } /> ) : null}

              { profileTab === "NOMINEE" ? ( <div className="rounded-xl bg-surface2/55 p-4 text-sm"> <p className="text-[11px] font-semibold uppercase text-muted">Registered Nominee</p> <p className="mt-1 text-base font-semibold text-ink">{ selectedCustomer.nomineeName || "Not provided" }</p> <p className="text-xs text-muted">Relationship: { selectedCustomer.nomineeRelation || "—" }</p> </div> ) : null}
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2 }}> <Button variant="secondary" onClick={() => setSelectedCustomer(null)}>Close</Button> </DialogActions>
          </>
        ) : null}
      </Dialog>
    </div>
=======
  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={6} />;
  if (error) return <PortalErrorState error={error} onRetry={() => void refresh()} />;

  return (
    <Card>
      <CardHeader
        title="Branch customers"
        subtitle="Server-scoped strictly to your assigned branch"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="CIF, name, email, IFSC…"
                className="h-9 w-56 rounded-lg border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none focus:border-brand"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
            >
              <option value="">All statuses</option>
              <option value="KYC_PENDING">KYC Pending</option>
              <option value="ACTIVE">Active</option>
            </select>
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </div>
        }
      />
      <CardBody>
        {filtered.length === 0 ? (
          <PortalEmptyState
            title="No branch customers found"
            description="No customer records mapped to your branch match the current search."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-3 py-2.5">CIF / Customer No</th>
                  <th className="px-3 py-2.5">Customer Name</th>
                  <th className="px-3 py-2.5">Contact</th>
                  <th className="px-3 py-2.5">Branch / IFSC</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Onboarded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {filtered.map((c) => (
                  <tr key={c.customer_id} className="hover:bg-surface2/60">
                    <td className="px-3 py-3 font-mono font-semibold text-ink">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="size-3.5 text-brand" /> {c.customer_no}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-medium text-ink">{c.full_name}</td>
                    <td className="px-3 py-3 text-muted">
                      <div>{c.email ?? "—"}</div>
                      {c.mobile ? <div className="text-[11px]">{c.mobile}</div> : null}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      <div>{c.branch ?? "Assigned Branch"}</div>
                      {c.branch_ifsc ? <div className="font-mono text-[11px]">{c.branch_ifsc}</div> : null}
                    </td>
                    <td className="px-3 py-3"><StatusBadge status={c.status} /></td>
                    <td className="px-3 py-3 text-right text-muted">{c.created_at ? formatDateTime(c.created_at) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardBody>
    </Card>
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
  );
}