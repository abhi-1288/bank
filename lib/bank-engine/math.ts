/**
 * Pure financial and Indian banking math helpers.
 * All monetary arithmetic operates strictly in integer paise (1 INR = 100 paise)
 * to avoid floating-point rounding drift.
 */

export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function isValidIfsc(ifsc: string): boolean {
  return IFSC_REGEX.test(ifsc.trim().toUpperCase());
}

export function rupeesToPaise(amount: string | number): number {
  const str = String(amount).trim().replaceAll(",", "");
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    throw new Error(`Invalid monetary amount: ${amount}`);
  }
  const [whole, frac = ""] = str.split(".");
  const padded = (frac + "00").slice(0, 2);
  const paise = BigInt(whole) * BigInt(100) + BigInt(padded);
  if (paise > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Amount exceeds safe integer range");
  }
  return Number(paise);
}

export function paiseToRupeesString(paise: number): string {
  const neg = paise < 0;
  const abs = Math.abs(Math.trunc(paise));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

export function formatINR(paise: number, compact = false): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 2,
    minimumFractionDigits: compact ? 0 : 2,
  }).format(rupees);
}

export function formatAccountNumber(params: {
  branchPrefix: string;
  productTypeCode: string;
  internalPrefix: string;
  sequenceDigits: number;
  sequence: number;
}): string {
  const seq = String(params.sequence).padStart(params.sequenceDigits, "0");
  return `${params.branchPrefix}${params.productTypeCode}${params.internalPrefix}${seq}`;
}

export function assertBalancedJournal(
  lines: ReadonlyArray<{ debitPaise: number; creditPaise: number }>,
): void {
  if (lines.length < 2) {
    throw new Error("DOUBLE_ENTRY_ERROR: journal requires at least two lines");
  }
  let debits = BigInt(0);
  let credits = BigInt(0);
  for (const line of lines) {
    if (!Number.isInteger(line.debitPaise) || !Number.isInteger(line.creditPaise)) {
      throw new Error("DOUBLE_ENTRY_ERROR: journal lines must use integer paise");
    }
    if (line.debitPaise < 0 || line.creditPaise < 0) {
      throw new Error("DOUBLE_ENTRY_ERROR: negative journal line amounts are prohibited");
    }
    if (line.debitPaise > 0 && line.creditPaise > 0) {
      throw new Error("DOUBLE_ENTRY_ERROR: a single line cannot have both debit and credit");
    }
    debits += BigInt(line.debitPaise);
    credits += BigInt(line.creditPaise);
  }
  if (debits <= BigInt(0) || debits !== credits) {
    throw new Error(`DOUBLE_ENTRY_ERROR: debits (${debits}) must equal credits (${credits})`);
  }
}

/** FD maturity using quarterly compounding (standard Indian retail deposit convention). */
export function calculateFdMaturityPaise(
  principalPaise: number,
  annualRateBps: number,
  tenureMonths: number,
  payoutMode: "CUMULATIVE" | "NON_CUMULATIVE" = "CUMULATIVE",
): { maturityAmountPaise: number; interestPaise: number } {
  const rate = annualRateBps / 10000;
  const years = tenureMonths / 12;
  if (payoutMode === "NON_CUMULATIVE") {
    const interest = Math.round(principalPaise * rate * years);
    return { maturityAmountPaise: principalPaise + interest, interestPaise: interest };
  }
  const n = 4; // quarterly compounding
  const factor = Math.pow(1 + rate / n, n * years);
  const maturity = Math.round(principalPaise * factor);
  return { maturityAmountPaise: maturity, interestPaise: maturity - principalPaise };
}

/** RD maturity approximating quarterly compounding on monthly installments. */
export function calculateRdMaturityPaise(
  installmentPaise: number,
  annualRateBps: number,
  tenureMonths: number,
): { totalDepositedPaise: number; maturityAmountPaise: number; interestPaise: number } {
  const rate = annualRateBps / 10000;
  let maturity = 0;
  for (let m = tenureMonths; m >= 1; m--) {
    maturity += installmentPaise * Math.pow(1 + rate / 4, (4 * m) / 12);
  }
  const maturityAmountPaise = Math.round(maturity);
  const totalDepositedPaise = installmentPaise * tenureMonths;
  return {
    totalDepositedPaise,
    maturityAmountPaise,
    interestPaise: maturityAmountPaise - totalDepositedPaise,
  };
}

/** Reducing-balance loan EMI and amortization schedule. */
export function calculateLoanEmiPaise(
  principalPaise: number,
  annualRateBps: number,
  tenureMonths: number,
): {
  emiPaise: number;
  totalPayablePaise: number;
  totalInterestPaise: number;
  schedule: Array<{ month: number; emiPaise: number; principalPaise: number; interestPaise: number; balancePaise: number }>;
} {
  const monthlyRate = annualRateBps / 10000 / 12;
  let emi = 0;
  if (monthlyRate === 0) {
    emi = Math.round(principalPaise / tenureMonths);
  } else {
    const pow = Math.pow(1 + monthlyRate, tenureMonths);
    emi = Math.round((principalPaise * monthlyRate * pow) / (pow - 1));
  }
  const schedule: Array<{ month: number; emiPaise: number; principalPaise: number; interestPaise: number; balancePaise: number }> = [];
  let balance = principalPaise;
  let totalInterest = 0;
  for (let month = 1; month <= tenureMonths; month++) {
    const interest = Math.round(balance * monthlyRate);
    let principalPart = emi - interest;
    let currentEmi = emi;
    if (month === tenureMonths || principalPart > balance) {
      principalPart = balance;
      currentEmi = principalPart + interest;
    }
    balance -= principalPart;
    totalInterest += interest;
    if (month <= 12 || month === tenureMonths) {
      schedule.push({
        month,
        emiPaise: currentEmi,
        principalPaise: principalPart,
        interestPaise: interest,
        balancePaise: Math.max(0, balance),
      });
    }
  }
  return {
    emiPaise: emi,
    totalPayablePaise: principalPaise + totalInterest,
    totalInterestPaise: totalInterest,
    schedule,
  };
}

export function csvEscape(value: unknown): string {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) return `"${str.replaceAll('"', '""')}"`;
  return str;
}
