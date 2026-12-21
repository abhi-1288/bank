"use client";

import { useState, type ReactNode } from "react";
import Avatar from "@mui/material/Avatar";
import Chip from "@mui/material/Chip";
import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import WifiRounded from "@mui/icons-material/WifiRounded";
import DirectionsCarRounded from "@mui/icons-material/DirectionsCarRounded";
import VerifiedRounded from "@mui/icons-material/VerifiedRounded";
import { formatINR, formatShortDate } from "@/lib/format";

/** Convert integer rupees to Indian numbering words (Crore / Lakh / Thousand / Hundred) */
export function amountToIndianWords(amountRupees: number): string {
  const n = Math.floor(Math.abs(amountRupees));
  if (n === 0) return "Zero Rupees Only";
  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const twoDigits = (num: number) =>
    num < 20 ? ones[num] : `${tens[Math.floor(num / 10)]}${num % 10 ? ` ${ones[num % 10]}` : ""}`;
  const threeDigits = (num: number) => {
    const h = Math.floor(num / 100);
    const rem = num % 100;
    return `${h ? `${ones[h]} Hundred${rem ? " " : ""}` : ""}${rem ? twoDigits(rem) : ""}`;
  };

  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));
  return `${parts.join(" ")} Rupees Only`;
}

/** Dynamic multi-bank crest mark */
export function BankLogo({
  initials = "BA",
  color = "#0b2545",
  size = 40,
}: {
  initials?: string;
  color?: string;
  size?: number;
}) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-xl text-white shadow-sm ring-1 ring-white/15"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${color} 0%, #134e9b 65%, #0d9488 100%)`,
      }}
    >
      <span className="text-xs font-bold tracking-tight" style={{ fontSize: Math.max(10, Math.round(size * 0.3)) }}>
        {initials.slice(0, 3).toUpperCase()}
      </span>
    </span>
  );
}

/** Customer / Employee Avatar with optional photo data URL */
export function CustomerAvatar({
  name,
  src,
  size = 44,
}: {
  name: string;
  src?: string | null;
  size?: number;
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <Avatar
      src={src ?? undefined}
      alt={name}
      sx={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.36),
        fontWeight: 700,
        background: "linear-gradient(135deg, #0b2545 0%, #134e9b 65%, #0d9488 100%)",
      }}
    >
      {initials || "CU"}
    </Avatar>
  );
}

export function EmployeeAvatar({
  name,
  src,
  size = 40,
}: {
  name: string;
  src?: string | null;
  size?: number;
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <Avatar
      src={src ?? undefined}
      alt={name}
      sx={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.36),
        fontWeight: 700,
        bgcolor: "#0d9488",
      }}
    >
      {initials || "EM"}
    </Avatar>
  );
}

/** Signature specimen preview box */
export function SignaturePreview({
  holderName,
  serialNo,
  imageSrc,
}: {
  holderName: string;
  serialNo: string;
  imageSrc?: string | null;
}) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface2/50 p-4">
      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-muted">
        <span>Specimen Signature</span>
        <span className="font-mono text-ink">{serialNo}</span>
      </div>
      <div className="mt-3 flex h-20 items-center justify-center rounded-lg border border-line bg-white px-4">
        {imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageSrc} alt={`Signature of ${holderName}`} className="max-h-16 object-contain" />
        ) : (
          <svg viewBox="0 0 260 60" className="h-14 w-full max-w-[240px]" aria-label={`Signature specimen for ${holderName}`}>
            <path
              d="M12 42 C 26 14, 38 14, 42 40 C 46 28, 56 26, 62 36 C 72 44, 88 18, 96 32 C 102 42, 118 28, 132 34 C 150 42, 168 20, 186 30 C 202 38, 220 26, 244 30"
              fill="none"
              stroke="#0b2545"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <line x1="16" y1="50" x2="244" y2="50" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3 3" />
          </svg>
        )}
      </div>
      <p className="mt-2 text-center text-[11px] text-muted">
        {holderName} · Authorised Specimen (Private Record)
      </p>
    </div>
  );
}

/** Premium metallic debit / credit / virtual / ATM bank card visual */
export function BankCard({
  bankName = "BANK APP",
  type,
  network,
  maskedNumber,
  holderName,
  expiry,
  status,
  dailyLimitPaise,
  footer,
}: {
  bankName?: string;
  type: "DEBIT" | "CREDIT" | "VIRTUAL" | "ATM" | "PREPAID";
  network: "RuPay" | "Visa" | "Mastercard" | string;
  maskedNumber: string;
  holderName: string;
  expiry: string;
  status: string;
  dailyLimitPaise?: number;
  footer?: ReactNode;
}) {
  const gradient =
    type === "CREDIT"
      ? "linear-gradient(135deg, #0f172a 0%, #1e293b 48%, #0f766e 100%)"
      : type === "VIRTUAL"
        ? "linear-gradient(135deg, #0d9488 0%, #0e7490 50%, #0b2545 100%)"
        : "linear-gradient(135deg, #0b2545 0%, #134e9b 58%, #0f766e 100%)";

  return (
    <div
      className="relative overflow-hidden rounded-2xl p-6 text-white shadow-lg ring-1 ring-white/15"
      style={{ background: gradient }}
    >
      {/* Subtle geometric card sheen */}
      <div
        className="pointer-events-none absolute -right-14 -top-14 size-48 rounded-full opacity-20"
        style={{ background: "radial-gradient(circle, #ffffff 0%, transparent 70%)" }}
      />
      <div
        className="pointer-events-none absolute -bottom-16 -left-12 size-44 rounded-full opacity-15"
        style={{ background: "radial-gradient(circle, #2dd4bf 0%, transparent 70%)" }}
      />

      <div className="relative flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AccountBalanceRounded sx={{ fontSize: 18, opacity: 0.9 }} />
          <span className="text-xs font-bold tracking-wider uppercase">{bankName}</span>
        </div>
        <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase backdrop-blur-sm">
          {type}
        </span>
      </div>

      {/* EMV Chip & Contactless Icon */}
      <div className="relative mt-6 flex items-center gap-3">
        <svg viewBox="0 0 42 30" className="h-7 w-10 rounded" aria-hidden>
          <rect x="0" y="0" width="42" height="30" rx="5" fill="#e5c158" />
          <rect x="1" y="1" width="40" height="28" rx="4" fill="none" stroke="#9e7a18" strokeWidth="1" />
          <line x1="14" y1="1" x2="14" y2="29" stroke="#9e7a18" strokeWidth="1" />
          <line x1="28" y1="1" x2="28" y2="29" stroke="#9e7a18" strokeWidth="1" />
          <line x1="1" y1="10" x2="41" y2="10" stroke="#9e7a18" strokeWidth="1" />
          <line x1="1" y1="20" x2="41" y2="20" stroke="#9e7a18" strokeWidth="1" />
        </svg>
        <WifiRounded sx={{ fontSize: 20, transform: "rotate(90deg)", opacity: 0.8 }} />
        <span className="ml-auto text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
          {status.replaceAll("_", " ")}
        </span>
      </div>

      <p className="relative mt-5 font-mono text-lg font-semibold tracking-[0.18em] sm:text-xl">
        {maskedNumber}
      </p>

      <div className="relative mt-6 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[9px] font-semibold uppercase tracking-widest text-white/65">Card Holder</p>
          <p className="truncate text-xs font-bold uppercase tracking-wide">{holderName}</p>
        </div>
        <div className="shrink-0 text-center">
          <p className="text-[9px] font-semibold uppercase tracking-widest text-white/65">Valid Thru</p>
          <p className="font-mono text-xs font-bold">{expiry}</p>
        </div>
        <div className="shrink-0 text-right">
          <span className="font-mono text-sm font-black italic tracking-wide text-white/95">
            {network}
          </span>
        </div>
      </div>

      {dailyLimitPaise !== undefined || footer ? (
        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-[11px] text-white/85">
          {dailyLimitPaise !== undefined ? (
            <span>Daily limit: {formatINR(dailyLimitPaise)}</span>
          ) : (
            <span />
          )}
          {footer}
        </div>
      ) : null}
    </div>
  );
}

/** Authentic Indian Bank Cheque visual preview (clearly watermarked SAMPLE) */
export function ChequePreview({
  bankName = "BANK APP",
  branchName = "Main Branch",
  ifsc = "BANK0000001",
  accountNumber = "0010100000001",
  holderName = "Account Holder",
  payee = "Bearer / Payee Name",
  amountRupees = 25000,
  chequeNo = "100001",
  dateStr,
}: {
  bankName?: string;
  branchName?: string;
  ifsc?: string;
  accountNumber?: string;
  holderName?: string;
  payee?: string;
  amountRupees?: number;
  chequeNo?: string;
  dateStr?: string;
}) {
  const dateDigits = (dateStr ?? new Date().toISOString().slice(0, 10))
    .replaceAll("-", "")
    .slice(0, 8)
    .split("");
  const formattedDate = dateDigits.length === 8
    ? [dateDigits[6], dateDigits[7], dateDigits[4], dateDigits[5], dateDigits[0], dateDigits[1], dateDigits[2], dateDigits[3]]
    : ["D", "D", "M", "M", "Y", "Y", "Y", "Y"];

  return (
    <div className="cheque-paper relative overflow-hidden rounded-xl border-2 border-[#b9cce6] p-5 text-[#0f172a] shadow-sm">
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="-rotate-12 select-none text-3xl font-black tracking-[0.25em] text-[#0b2545]/6 sm:text-5xl">
          SAMPLE
        </span>
      </div>

      <div className="relative flex flex-wrap items-start justify-between gap-3 border-b border-[#b9cce6] pb-3">
        <div className="flex items-center gap-2.5">
          <BankLogo initials={bankName.slice(0, 2)} size={34} />
          <div>
            <p className="text-sm font-extrabold tracking-tight text-[#0b2545]">{bankName.toUpperCase()}</p>
            <p className="text-[11px] font-medium text-[#475569]">
              {branchName} · IFSC: <span className="font-mono font-bold text-[#0b2545]">{ifsc}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1" aria-label="Cheque date">
          {formattedDate.map((d, i) => (
            <span
              key={i}
              className="grid size-6 place-items-center border border-[#64748b] bg-white font-mono text-xs font-bold text-[#0b2545]"
            >
              {d}
            </span>
          ))}
        </div>
      </div>

      <div className="relative mt-4 space-y-3 text-xs">
        <div className="flex items-baseline gap-2">
          <span className="shrink-0 font-bold text-[#475569]">PAY</span>
          <div className="flex-1 border-b border-[#64748b] pb-0.5 font-semibold text-[#0b2545]">
            {payee}
          </div>
          <span className="shrink-0 text-[10px] font-semibold text-[#64748b]">OR BEARER</span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-baseline gap-2">
            <span className="shrink-0 font-bold text-[#475569]">RUPEES</span>
            <div className="flex-1 border-b border-[#64748b] pb-0.5 font-medium italic text-[#0b2545]">
              {amountToIndianWords(amountRupees)}
            </div>
          </div>
          <div className="flex shrink-0 items-center rounded border-2 border-[#0b2545] bg-white px-3 py-1.5 font-mono text-sm font-bold text-[#0b2545]">
            ₹ {amountRupees.toLocaleString("en-IN")}/-
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 pt-2">
          <div className="rounded border border-[#94a3b8] bg-white px-3 py-1.5">
            <span className="block text-[9px] font-bold uppercase text-[#64748b]">A/C No.</span>
            <span className="font-mono text-xs font-bold text-[#0b2545]">{accountNumber}</span>
          </div>
          <div className="text-right">
            <div className="mb-1 border-b border-dashed border-[#64748b] px-6 pb-1 font-serif text-sm italic text-[#0b2545]">
              {holderName}
            </div>
            <p className="text-[10px] font-semibold uppercase text-[#475569]">Please sign above</p>
          </div>
        </div>
      </div>

      {/* MICR Band */}
      <div className="relative mt-4 flex items-center justify-center gap-6 rounded bg-white/85 px-4 py-1.5 font-mono text-[11px] font-semibold tracking-[0.22em] text-[#334155]">
        <span>⑈{chequeNo}⑈</span>
        <span>400001001⑆</span>
        <span>{accountNumber.slice(-6)}⑈</span>
        <span>31</span>
      </div>
    </div>
  );
}

/** Authentic Demand Draft / Pay Order specimen visual */
export function DemandDraftPreview({
  bankName = "BANK APP",
  draftType = "DEMAND_DRAFT",
  draftNo,
  beneficiaryName,
  amountPaise,
  payableLocation,
  status,
  createdAt,
}: {
  bankName?: string;
  draftType: "DEMAND_DRAFT" | "PAY_ORDER" | string;
  draftNo: string;
  beneficiaryName: string;
  amountPaise: number;
  payableLocation: string;
  status: string;
  createdAt: string;
}) {
  const rupees = Math.round(amountPaise / 100);
  const label = draftType === "PAY_ORDER" ? "BANKER'S CHEQUE / PAY ORDER" : "DEMAND DRAFT";
  return (
    <div className="relative overflow-hidden rounded-xl border-2 border-[#0d9488]/40 bg-gradient-to-br from-[#f0fdfa] via-white to-[#eff6ff] p-5 text-[#0f172a] shadow-sm">
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="-rotate-12 select-none text-3xl font-black tracking-[0.2em] text-[#0d9488]/8">
          SPECIMEN
        </span>
      </div>
      <div className="relative flex flex-wrap items-start justify-between gap-2 border-b border-[#99f6e4] pb-3">
        <div className="flex items-center gap-2.5">
          <BankLogo initials={bankName.slice(0, 2)} color="#0f766e" size={32} />
          <div>
            <p className="text-sm font-extrabold text-[#0b2545]">{bankName.toUpperCase()}</p>
            <p className="text-[10px] font-bold tracking-widest text-[#0f766e]">{label}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-mono text-xs font-bold text-[#0b2545]">No. {draftNo}</p>
          <p className="text-[11px] text-[#475569]">{formatShortDate(createdAt)}</p>
        </div>
      </div>
      <div className="relative mt-3 space-y-2 text-xs">
        <p>
          <span className="font-semibold text-[#475569]">ON DEMAND PAY:</span>{" "}
          <span className="font-bold text-[#0b2545]">{beneficiaryName}</span>
        </p>
        <p>
          <span className="font-semibold text-[#475569]">THE SUM OF:</span>{" "}
          <span className="italic text-[#0b2545]">{amountToIndianWords(rupees)}</span>
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <span className="text-[11px] text-[#475569]">
            Payable at: <strong className="text-[#0b2545]">{payableLocation}</strong>
          </span>
          <span className="rounded border-2 border-[#0f766e] bg-white px-3 py-1 font-mono text-sm font-bold text-[#0f766e]">
            {formatINR(amountPaise)}
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-dashed border-[#cbd5e1] pt-2 text-[10px] text-[#64748b]">
          <span>Status: <strong className="text-[#0b2545]">{status}</strong></span>
          <span>Authorised Signatory · Sample Instrument</span>
        </div>
      </div>
    </div>
  );
}

/** Realistic FASTag windshield pass graphic */
export function FastagCardPreview({
  tagId,
  vehicleNumber,
  vehicleClass,
  balancePaise,
  status,
  autoRecharge,
}: {
  tagId: string;
  vehicleNumber: string;
  vehicleClass: string;
  balancePaise: number;
  status: string;
  autoRecharge: boolean;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-orange-300/60 bg-gradient-to-br from-[#fff7ed] via-white to-[#ecfeff] p-5 text-[#0f172a] shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-[#ea580c] text-white">
            <DirectionsCarRounded sx={{ fontSize: 18 }} />
          </span>
          <div>
            <p className="text-xs font-black tracking-wide text-[#0b2545]">FASTag</p>
            <p className="text-[10px] font-semibold uppercase text-[#ea580c]">Sandbox Pass</p>
          </div>
        </div>
        <Chip
          size="small"
          label={status}
          color={status === "ACTIVE" ? "success" : "warning"}
          sx={{ fontSize: 10, height: 22 }}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">Vehicle No.</p>
          <p className="font-mono text-lg font-extrabold tracking-wider text-[#0b2545]">{vehicleNumber}</p>
          <p className="mt-0.5 text-[11px] font-mono text-[#475569]">
            {tagId} · {vehicleClass}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">Wallet Balance</p>
          <p className="font-mono text-xl font-bold text-[#0f766e] tabular">{formatINR(balancePaise)}</p>
          <p className="text-[10px] text-[#64748b]">Auto-recharge: {autoRecharge ? "On" : "Off"}</p>
        </div>
      </div>
    </div>
  );
}

/** Fixed / Recurring Deposit Certificate specimen */
export function FdCertificatePreview({
  bankName = "BANK APP",
  certificateNo,
  type,
  principalPaise,
  maturityAmountPaise,
  interestRateBps,
  tenureMonths,
  maturityDate,
}: {
  bankName?: string;
  certificateNo: string;
  type: "FD" | "RD";
  principalPaise: number;
  maturityAmountPaise: number;
  interestRateBps: number;
  tenureMonths: number;
  maturityDate: string;
}) {
  return (
    <div className="rounded-xl border-2 border-[#0b2545]/20 bg-gradient-to-br from-[#f8fafc] via-white to-[#f0f9ff] p-4 text-[#0f172a]">
      <div className="flex items-start justify-between gap-2 border-b border-[#cbd5e1] pb-2.5">
        <div className="flex items-center gap-2">
          <VerifiedRounded sx={{ color: "#0d9488", fontSize: 20 }} />
          <div>
            <p className="text-xs font-extrabold tracking-wide text-[#0b2545]">
              {bankName} · {type === "FD" ? "FIXED DEPOSIT RECEIPT" : "RECURRING DEPOSIT"}
            </p>
            <p className="font-mono text-[11px] text-[#475569]">Cert No: {certificateNo}</p>
          </div>
        </div>
        <span className="rounded-md bg-[#0b2545] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
          {(interestRateBps / 100).toFixed(2)}% p.a.
        </span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <div>
          <p className="text-[10px] uppercase text-[#64748b]">{type === "FD" ? "Principal" : "Installment"}</p>
          <p className="font-mono font-bold text-[#0b2545]">{formatINR(principalPaise)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase text-[#64748b]">Maturity Value</p>
          <p className="font-mono font-bold text-[#059669]">{formatINR(maturityAmountPaise)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase text-[#64748b]">Matures ({tenureMonths}m)</p>
          <p className="font-mono font-bold text-[#0b2545]">{formatShortDate(maturityDate)}</p>
        </div>
      </div>
    </div>
  );
}

/** Minimalist local SVG product illustration */
export function ProductIllustration({
  kind = "SAVINGS",
  className = "size-11",
}: {
  kind?: "SAVINGS" | "CURRENT" | "FD" | "RD" | "LOAN" | "CARD";
  className?: string;
}) {
  const [hover, setHover] = useState(false);
  const bg =
    kind === "FD" || kind === "RD"
      ? "#0d9488"
      : kind === "LOAN"
        ? "#d97706"
        : kind === "CURRENT"
          ? "#134e9b"
          : "#0b2545";

  return (
    <span
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={`inline-grid shrink-0 place-items-center rounded-xl transition-transform duration-200 ${hover ? "scale-105" : ""} ${className}`}
      style={{ backgroundColor: `${bg}16`, color: bg }}
    >
      <svg viewBox="0 0 32 32" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {kind === "SAVINGS" ? (
          <>
            <path d="M5 13h22L16 5 5 13Z" />
            <path d="M8 13v11M16 13v11M24 13v11M4 26h24" />
          </>
        ) : kind === "CURRENT" ? (
          <>
            <rect x="5" y="9" width="22" height="16" rx="2.5" />
            <path d="M11 9V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2M5 16h22" />
          </>
        ) : kind === "FD" || kind === "RD" ? (
          <>
            <circle cx="16" cy="16" r="10" />
            <path d="M16 10v6l4 2.5" />
          </>
        ) : kind === "LOAN" ? (
          <>
            <path d="M6 25l8-8 5 4 7-9" />
            <path d="M21 12h5v5" />
          </>
        ) : (
          <>
            <rect x="4" y="8" width="24" height="16" rx="3" />
            <path d="M4 13h24M9 19h6" />
          </>
        )}
      </svg>
    </span>
  );
}
