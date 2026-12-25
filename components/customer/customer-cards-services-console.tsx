"use client";

import { useState, type FormEvent } from "react";
import { CreditCard, Lock, RefreshCw } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime, formatINR } from "@/lib/format";

interface CardsServicesPayload {
  accounts: Array<{ id: string; accountNumber: string }>;
  cards: Array<{
    id: string;
    type: string;
    maskedNumber: string;
    network: string;
    status: string;
    onlineEnabled: boolean;
    internationalEnabled: boolean;
    dailyLimitPaise: number;
    greenPinRequestedAt: string | null;
  }>;
  chequeBooks: Array<{
    id: string;
    startSerial: number;
    endSerial: number;
    leavesUsed: number;
    status: string;
    requestedAt: string;
  }>;
  demandDrafts: Array<{
    id: string;
    draftNo: string;
    draftType: string;
    beneficiaryName: string;
    amountPaise: number;
    status: string;
    createdAt: string;
  }>;
}

export function CustomerCardsServicesConsole() {
  const { data, loading, refreshing, error, refresh, mutate } = usePortalData<CardsServicesPayload>(
    "/api/v1/customer/cards-services",
  );
  const [leaves, setLeaves] = useState("20");

  const handleChequeRequest = async (e: FormEvent) => {
    e.preventDefault();
    const accountId = data?.accounts[0]?.id;
    if (!accountId) return;
    await mutate(
      "/api/v1/customer/cards-services",
      { method: "POST", body: { action: "REQUEST_CHEQUE_BOOK", accountId, leaves: Number(leaves) } },
      "Cheque book requested",
    );
  };

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={5} />;
  if (error || !data) {
    return (
      <PortalErrorState
        error={error ?? { message: "No response received.", status: 500, code: "EMPTY_RESPONSE", kind: "error" }}
        onRetry={() => void refresh()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
          <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <Card>
        <CardHeader title="Cards & security controls" subtitle="No plaintext PINs or CVVs are ever stored or displayed" />
        <CardBody>
          {data.cards.length === 0 ? (
            <PortalEmptyState title="No cards issued" description="Issued debit and credit cards linked to your accounts will appear here." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.cards.map((c) => (
                <div key={c.id} className="rounded-2xl border border-line bg-surface2/25 p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <CreditCard className="size-5 text-brand" />
                      <div>
                        <p className="font-mono text-sm font-semibold text-ink">{c.maskedNumber}</p>
                        <p className="text-[11px] text-muted">{c.type} · {c.network}</p>
                      </div>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="mt-3 text-xs text-muted">Daily limit: <span className="font-semibold text-ink">{formatINR(c.dailyLimitPaise)}</span></p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        void mutate(
                          "/api/v1/customer/cards-services",
                          {
                            method: "POST",
                            body: {
                              action: "UPDATE_CARD_CONTROLS",
                              cardId: c.id,
                              onlineEnabled: !c.onlineEnabled,
                              internationalEnabled: c.internationalEnabled,
                              dailyLimitPaise: c.dailyLimitPaise,
                            },
                          },
                          "Card controls updated",
                        )
                      }
                    >
                      Online: {c.onlineEnabled ? "On" : "Off"}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        void mutate(
                          "/api/v1/customer/cards-services",
                          { method: "POST", body: { action: "REQUEST_GREEN_PIN", cardId: c.id } },
                          "Green PIN request queued",
                        )
                      }
                    >
                      Green PIN
                    </Button>
                    {c.status !== "BLOCKED" ? (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          void mutate(
                            "/api/v1/customer/cards-services",
                            { method: "POST", body: { action: "BLOCK_CARD", cardId: c.id } },
                            "Card blocked",
                          )
                        }
                      >
                        <Lock className="size-3.5" /> Block
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Cheque books" subtitle="Request and track cheque book dispatch" />
        <CardBody className="space-y-4">
          <form onSubmit={(e) => void handleChequeRequest(e)} className="flex flex-wrap items-center gap-2">
            <select value={leaves} onChange={(e) => setLeaves(e.target.value)} className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink">
              <option value="20">20 leaves</option>
              <option value="50">50 leaves</option>
              <option value="100">100 leaves</option>
            </select>
            <Button type="submit" size="sm" disabled={data.accounts.length === 0}>Request cheque book</Button>
          </form>

          {data.chequeBooks.length === 0 ? (
            <PortalEmptyState title="No cheque books requested" description="Submit a request above to order a cheque book." />
          ) : (
            <ul className="space-y-2">
              {data.chequeBooks.map((b) => (
                <li key={b.id} className="flex items-center justify-between rounded-xl border border-line p-3 text-xs">
                  <div>
                    <p className="font-mono font-semibold text-ink">Serials {b.startSerial} – {b.endSerial}</p>
                    <p className="text-[11px] text-muted">{formatDateTime(b.requestedAt)}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
