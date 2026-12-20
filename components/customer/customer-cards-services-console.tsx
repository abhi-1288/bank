"use client";

import { useState, type FormEvent } from "react";
import { CreditCard, KeyRound, Lock, ShieldBan } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatDateTime, formatINR } from "@/lib/format";
import type { BankAccount, CardRecord, ChequeBookRecord, DemandDraftRecord } from "@/lib/bank-engine/types";

interface CardsServicesSnapshot {
  accounts: BankAccount[];
  cards: CardRecord[];
  chequeBooks: ChequeBookRecord[];
  demandDrafts: DemandDraftRecord[];
}

export function CustomerCardsServicesConsole() {
  const { data, loading, mutate } = useSandboxData<CardsServicesSnapshot>();
  const [tab, setTab] = useState<"CARDS" | "CHEQUES" | "DRAFTS">("CARDS");

  const [newCardType, setNewCardType] = useState<"DEBIT" | "CREDIT" | "VIRTUAL" | "ATM">("VIRTUAL");
  const [newCardNetwork, setNewCardNetwork] = useState<"RuPay" | "Visa" | "Mastercard">("RuPay");
  const [stopSerial, setStopSerial] = useState<Record<string, string>>({});

  const [ddBeneficiary, setDdBeneficiary] = useState("");
  const [ddAmount, setDdAmount] = useState("10000");
  const [ddLocation, setDdLocation] = useState("Mumbai");
  const [ddType, setDdType] = useState<"DEMAND_DRAFT" | "PAY_ORDER">("DEMAND_DRAFT");

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;
  const defaultAccountId = data.accounts[0]?.id ?? "";

  async function handleRequestDraft(e: FormEvent) {
    e.preventDefault();
    const res = await mutate(
      "customer.requestDemandDraft",
      {
        accountId: defaultAccountId,
        draftType: ddType,
        beneficiaryName: ddBeneficiary,
        amount: ddAmount,
        payableLocation: ddLocation,
      },
      `${ddType === "DEMAND_DRAFT" ? "Demand Draft" : "Pay Order"} requested`,
    );
    if (res.ok) setDdBeneficiary("");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-surface2 p-1 w-fit">
        {(
          [
            ["CARDS", "Cards & Green PIN"],
            ["CHEQUES", "Cheque Books"],
            ["DRAFTS", "Demand Drafts & Pay Orders"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === k ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "CARDS" ? (
        <div className="space-y-5">
          <Alert tone="info" title="Green PIN Sandbox">
            Real card PIN setting uses HSM-backed IVR/ATM cryptography. Clicking Request Green PIN logs a simulated OTP/PIN workflow timestamp.
          </Alert>

          <Card>
            <CardHeader title="Request a new card" subtitle="Issued in REQUESTED status until bank approval" />
            <CardBody className="flex flex-wrap items-end gap-3">
              <Field label="Card Type">
                <Select value={newCardType} onChange={(e) => setNewCardType(e.target.value as typeof newCardType)} className="w-40">
                  <option value="DEBIT">Debit Card</option>
                  <option value="CREDIT">Credit Card</option>
                  <option value="VIRTUAL">Virtual Card</option>
                  <option value="ATM">ATM Card</option>
                </Select>
              </Field>
              <Field label="Network">
                <Select value={newCardNetwork} onChange={(e) => setNewCardNetwork(e.target.value as typeof newCardNetwork)} className="w-36">
                  <option value="RuPay">RuPay</option>
                  <option value="Visa">Visa</option>
                  <option value="Mastercard">Mastercard</option>
                </Select>
              </Field>
              <Button
                onClick={() =>
                  mutate(
                    "customer.requestCard",
                    { accountId: defaultAccountId, type: newCardType, network: newCardNetwork },
                    `${newCardType} card requested`,
                  )
                }
              >
                <CreditCard className="size-4" /> Request Card
              </Button>
            </CardBody>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            {data.cards.map((card) => (
              <Card key={card.id}>
                <CardBody className="space-y-4">
                  <div className="rounded-xl bg-gradient-to-br from-[#0f3d6e] to-[#0b2545] p-5 text-white">
                    <div className="flex items-center justify-between text-xs opacity-80">
                      <span>{card.type} CARD</span>
                      <span className="font-semibold">{card.network}</span>
                    </div>
                    <p className="mt-5 font-mono text-lg tracking-widest">{card.maskedNumber}</p>
                    <div className="mt-4 flex items-center justify-between text-xs">
                      <span className="uppercase">{card.holderName}</span>
                      <span className="font-mono">{card.expiry}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={card.status} />
                    <span className="font-mono text-xs text-muted">
                      Daily limit: {formatINR(card.dailyLimitPaise)}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <label className="block text-muted">
                      Adjust daily spending limit (₹5,000 – ₹2,00,000)
                      <input
                        type="range"
                        min={5000}
                        max={200000}
                        step={5000}
                        defaultValue={Math.round(card.dailyLimitPaise / 100)}
                        onMouseUp={(e) =>
                          void mutate(
                            "customer.updateCard",
                            { cardId: card.id, dailyLimit: (e.target as HTMLInputElement).value },
                            "Card daily limit updated",
                          )
                        }
                        className="mt-1 w-full accent-[#0f3d6e]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        mutate(
                          "customer.updateCard",
                          { cardId: card.id, onlineEnabled: !card.onlineEnabled },
                          `Online usage ${card.onlineEnabled ? "disabled" : "enabled"}`,
                        )
                      }
                    >
                      Online: {card.onlineEnabled ? "ON" : "OFF"}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        mutate(
                          "customer.updateCard",
                          { cardId: card.id, internationalEnabled: !card.internationalEnabled },
                          `International usage ${card.internationalEnabled ? "disabled" : "enabled"}`,
                        )
                      }
                    >
                      Intl: {card.internationalEnabled ? "ON" : "OFF"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        mutate(
                          "customer.updateCard",
                          { cardId: card.id, status: card.status === "LOCKED" ? "ACTIVE" : "LOCKED" },
                          card.status === "LOCKED" ? "Card unlocked" : "Card temporarily locked",
                        )
                      }
                    >
                      <Lock className="size-3.5" /> {card.status === "LOCKED" ? "Unlock" : "Lock"}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        mutate("customer.updateCard", { cardId: card.id, status: "BLOCKED" }, "Card permanently blocked")
                      }
                    >
                      <ShieldBan className="size-3.5" /> Block
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => mutate("customer.updateCard", { cardId: card.id, greenPin: true }, "Green PIN Sandbox OTP logged")}
                    >
                      <KeyRound className="size-3.5" /> Green PIN
                    </Button>
                  </div>
                  {card.greenPinRequestedAt ? (
                    <p className="text-[11px] text-muted">
                      Last Green PIN sandbox request: {formatDateTime(card.greenPinRequestedAt)}
                    </p>
                  ) : null}
                </CardBody>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {tab === "CHEQUES" ? (
        <Card>
          <CardHeader
            title="Cheque books & stop payment"
            subtitle="Request new cheque books or mark individual leaf serials as stopped"
            action={
              <Button
                size="sm"
                onClick={() =>
                  mutate("customer.requestChequeBook", { accountId: defaultAccountId }, "Cheque book requested")
                }
              >
                Request New Cheque Book
              </Button>
            }
          />
          <div className="divide-y divide-line">
            {data.chequeBooks.map((cb) => (
              <div key={cb.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-semibold text-ink">
                      Leaves {cb.startSerial} – {cb.endSerial}
                    </p>
                    <p className="text-xs text-muted">
                      Used: {cb.leavesUsed} · Stopped: {cb.stoppedSerials.length} · Requested {formatDateTime(cb.requestedAt)}
                    </p>
                  </div>
                  <StatusBadge status={cb.status} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="number"
                    placeholder={`Serial (${cb.startSerial}–${cb.endSerial})`}
                    value={stopSerial[cb.id] ?? ""}
                    onChange={(e) => setStopSerial((p) => ({ ...p, [cb.id]: e.target.value }))}
                    className="h-8 w-44 font-mono text-xs"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const s = stopSerial[cb.id];
                      if (!s) return;
                      void mutate(
                        "customer.stopCheque",
                        { chequeBookId: cb.id, serial: Number(s), reason: "Customer stop payment" },
                        `Stop payment recorded for leaf ${s}`,
                      );
                      setStopSerial((p) => ({ ...p, [cb.id]: "" }));
                    }}
                  >
                    Stop Payment
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {tab === "DRAFTS" ? (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card>
            <CardHeader title="Request DD / Pay Order" subtitle="Charges & GST preview applied on issue" />
            <CardBody>
              <form onSubmit={handleRequestDraft} className="space-y-3">
                <Field label="Instrument Type">
                  <Select value={ddType} onChange={(e) => setDdType(e.target.value as typeof ddType)}>
                    <option value="DEMAND_DRAFT">Demand Draft</option>
                    <option value="PAY_ORDER">Pay Order (Banker&apos;s Cheque)</option>
                  </Select>
                </Field>
                <Field label="Beneficiary Name">
                  <Input required value={ddBeneficiary} onChange={(e) => setDdBeneficiary(e.target.value)} />
                </Field>
                <Field label="Amount (INR)">
                  <Input required type="number" min="100" value={ddAmount} onChange={(e) => setDdAmount(e.target.value)} className="font-mono tabular" />
                </Field>
                <Field label="Payable Location">
                  <Input required value={ddLocation} onChange={(e) => setDdLocation(e.target.value)} />
                </Field>
                <Button type="submit" className="w-full">Submit Request</Button>
              </form>
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Issued & requested drafts" subtitle={`${data.demandDrafts.length} instrument(s)`} />
            <div className="divide-y divide-line">
              {data.demandDrafts.map((dd) => (
                <div key={dd.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="font-mono text-xs font-semibold text-brand">{dd.draftNo}</p>
                    <p className="text-sm font-semibold text-ink">{dd.beneficiaryName}</p>
                    <p className="text-xs text-muted">
                      {dd.draftType} · Payable at {dd.payableLocation} · Fee {formatINR(dd.chargesPaise + dd.taxPaise)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-ink tabular">{formatINR(dd.amountPaise)}</p>
                    <StatusBadge status={dd.status} />
                  </div>
                </div>
              ))}
              {data.demandDrafts.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted">No demand drafts requested yet.</p>
              ) : null}
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
