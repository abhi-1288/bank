"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import DomainRounded from "@mui/icons-material/DomainRounded";
import KeyRounded from "@mui/icons-material/KeyRounded";
import LockRounded from "@mui/icons-material/LockRounded";
import PersonRounded from "@mui/icons-material/PersonRounded";
import TagRounded from "@mui/icons-material/TagRounded";
import VisibilityOffRounded from "@mui/icons-material/VisibilityOffRounded";
import VisibilityRounded from "@mui/icons-material/VisibilityRounded";
import { describeApiError } from "@/lib/http/client-error";

const STAFF_PORTALS = [
  { value: "BANK_ADMIN", label: "Bank Admin / Owner" },
  { value: "HEAD_OFFICE", label: "Head Office Official" },
  { value: "BRANCH", label: "Branch Employee / Teller" },
  { value: "PLATFORM", label: "Platform Admin" },
] as const;

const REDIRECTS: Record<string, string> = {
  PLATFORM: "/platform",
  BANK_ADMIN: "/bank-admin",
  HEAD_OFFICE: "/head-office",
  BRANCH: "/branch",
  CUSTOMER: "/customer",
};

interface BranchOption {
  id: string;
  name: string;
  branchCode: string;
  city: string;
}

export function LoginForm({
  audience,
  defaultTenantCode,
}: {
  audience: "customer" | "staff";
  defaultTenantCode?: string;
}) {
  const router = useRouter();
  const [portal, setPortal] = useState<string>(audience === "customer" ? "CUSTOMER" : "BANK_ADMIN");
  const [bankCode, setBankCode] = useState(defaultTenantCode ?? "");
  const [bankName, setBankName] = useState<string | null>(null);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [branchId, setBranchId] = useState("");
  const [branchLookupState, setBranchLookupState] = useState<"idle" | "loading" | "found" | "not_found">("idle");
  const [bankSecretCode, setBankSecretCode] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [accountNumber, setAccountNumber] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const needsBank = portal !== "PLATFORM";
  const isCustomer = audience === "customer";

  useEffect(() => {
    if (!needsBank) return;
    const code = bankCode.trim().toUpperCase();
    if (code.length < 3) {
      queueMicrotask(() => {
        setBankName(null);
        setBranches([]);
        setBranchId("");
        setBranchLookupState("idle");
      });
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setBranchLookupState("loading");
      try {
        const res = await fetch(`/api/v1/auth/banks/${encodeURIComponent(code)}/branches`, { cache: "no-store" });
        if (cancelled) return;
        if (!res.ok) {
          setBankName(null);
          setBranches([]);
          setBranchId("");
          setBranchLookupState("not_found");
          return;
        }
        const json = (await res.json()) as { displayName: string; branches: BranchOption[] };
        if (cancelled) return;
        setBankName(json.displayName);
        setBranches(json.branches);
        setBranchId((prev) => (json.branches.some((b) => b.id === prev) ? prev : json.branches[0]?.id ?? ""));
        setBranchLookupState("found");
      } catch {
        if (!cancelled) setBranchLookupState("idle");
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [bankCode, needsBank]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portal,
          ...(isCustomer ? { accountNumber: accountNumber.trim() } : { identifier: identifier.trim() }),
          password,
          ...(needsBank
            ? {
                tenantCode: bankCode.trim().toUpperCase(),
                branchId: branchId || undefined,
                bankSecretCode: bankSecretCode.trim(),
              }
            : {}),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(describeApiError(data, `Sign in failed (HTTP ${response.status}).`));
        return;
      }

      const resolvedPortal = String(data.portal ?? portal);

      // Client-side session marker for UI/session timer (actual auth remains in HttpOnly cookie).
      try {
        sessionStorage.setItem(
          "bankapp:session",
          JSON.stringify({
            portal: resolvedPortal,
            tenantCode: needsBank ? bankCode.trim().toUpperCase() : null,
            identifier: isCustomer ? accountNumber.trim() : identifier.trim(),
            signedInAt: new Date().toISOString(),
          }),
        );
        sessionStorage.setItem("bankapp:lastActivity", String(Date.now()));
      } catch {
        // ignore storage errors (private mode / blocked storage)
      }

      router.push(data.redirectTo ?? REDIRECTS[resolvedPortal] ?? "/");
      router.refresh();
    } catch (cause) {
      setError(describeApiError(null, `Unable to reach the server: ${cause instanceof Error ? cause.message : String(cause)}`));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Box component="form" onSubmit={submit}>
      <Stack spacing={2.25}>
        {error ? (
          <Alert severity="error" variant="outlined" sx={{ borderRadius: 2.5 }}>
            <AlertTitle sx={{ fontWeight: 700, fontSize: 13 }}>Sign in failed</AlertTitle>
            <Typography component="span" sx={{ display: "block", whiteSpace: "pre-wrap", wordBreak: "break-word", fontFamily: "var(--font-jetbrains-mono)", fontSize: 12 }}>
              {error}
            </Typography>
          </Alert>
        ) : null}

        {audience === "staff" ? (
          <TextField
            select
            fullWidth
            id="portal"
            label="Portal"
            value={portal}
            onChange={(event) => setPortal(event.target.value)}
          >
            {STAFF_PORTALS.map((item) => (
              <MenuItem key={item.value} value={item.value}>
                {item.label}
              </MenuItem>
            ))}
          </TextField>
        ) : null}

        {needsBank ? (
          <Stack spacing={2}>
            <Divider textAlign="left">
              <Typography variant="caption" sx={{ fontWeight: 700, color: "text.secondary", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                Bank verification
              </Typography>
            </Divider>

            <TextField
              fullWidth
              required
              id="bankCode"
              label="Bank Code"
              value={bankCode}
              onChange={(event) =>
                setBankCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))
              }
              placeholder="e.g. APEX"
              autoComplete="organization"
              helperText={
                branchLookupState === "loading"
                  ? "Looking up bank branches…"
                  : branchLookupState === "not_found"
                    ? "No bank found with this code yet. Create one via Register a new bank."
                    : branchLookupState === "found"
                      ? undefined
                      : "Enter the bank code chosen during Bank Setup."
              }
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <AccountBalanceRounded fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                  endAdornment:
                    branchLookupState === "loading" ? (
                      <InputAdornment position="end">
                        <CircularProgress size={16} />
                      </InputAdornment>
                    ) : branchLookupState === "found" ? (
                      <InputAdornment position="end">
                        <CheckCircleRounded fontSize="small" color="success" />
                      </InputAdornment>
                    ) : null,
                  sx: { fontFamily: "var(--font-jetbrains-mono)", textTransform: "uppercase" },
                },
              }}
            />

            {branchLookupState === "found" && bankName ? (
              <Chip
                icon={<CheckCircleRounded sx={{ fontSize: 16 }} />}
                label={`Verified bank: ${bankName}`}
                color="success"
                variant="outlined"
                size="small"
                sx={{ alignSelf: "flex-start", fontWeight: 600 }}
              />
            ) : null}

            <TextField
              select
              fullWidth
              id="branchId"
              label="Branch Name"
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
              disabled={branches.length === 0}
              required={branches.length > 0}
              helperText={
                branches.length === 0 ? "Enter a valid bank code to load branch options." : undefined
              }
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <DomainRounded fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                },
              }}
            >
              {branches.length === 0 ? (
                <MenuItem value="">No branches loaded</MenuItem>
              ) : (
                branches.map((b) => (
                  <MenuItem key={b.id} value={b.id}>
                    {b.name} ({b.branchCode}) — {b.city}
                  </MenuItem>
                ))
              )}
            </TextField>

            <TextField
              fullWidth
              required
              id="bankSecretCode"
              label="Bank Secret Code"
              type={showSecret ? "text" : "password"}
              value={bankSecretCode}
              onChange={(event) => setBankSecretCode(event.target.value)}
              placeholder="Enter bank secret code"
              helperText="Private bank-only code set by the Bank Owner."
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <KeyRounded fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        onClick={() => setShowSecret((s) => !s)}
                        aria-label={showSecret ? "Hide bank secret code" : "Show bank secret code"}
                      >
                        {showSecret ? <VisibilityOffRounded fontSize="small" /> : <VisibilityRounded fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                  sx: { fontFamily: "var(--font-jetbrains-mono)" },
                },
              }}
            />
          </Stack>
        ) : null}

        <Stack spacing={2}>
          <Divider textAlign="left">
            <Typography variant="caption" sx={{ fontWeight: 700, color: "text.secondary", letterSpacing: "0.06em", textTransform: "uppercase" }}>
              {isCustomer ? "Account credentials" : "Sign-in credentials"}
            </Typography>
          </Divider>

          {isCustomer ? (
            <TextField
              fullWidth
              required
              id="accountNumber"
              label="Account Number"
              value={accountNumber}
              onChange={(event) => setAccountNumber(event.target.value.replace(/\s+/g, ""))}
              placeholder="e.g. 0010100000001"
              autoComplete="username"
              helperText="Your first / primary account number issued by your branch."
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <TagRounded fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                  sx: { fontFamily: "var(--font-jetbrains-mono)" },
                },
              }}
            />
          ) : (
            <TextField
              fullWidth
              required
              id="identifier"
              label="Email or Mobile Number"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="name@example.com or 9876543210"
              autoComplete="username"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <PersonRounded fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                },
              }}
            />
          )}

          <TextField
            fullWidth
            required
            id="password"
            label="Password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={isCustomer ? "Enter your account password" : "Enter your password"}
            autoComplete="current-password"
            helperText={isCustomer ? "Password set by your branch employee during onboarding." : undefined}
            slotProps={{
              htmlInput: { minLength: 8 },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <LockRounded fontSize="small" color="action" />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <VisibilityOffRounded fontSize="small" /> : <VisibilityRounded fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />
        </Stack>

        <Button
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          disabled={loading}
          endIcon={loading ? <CircularProgress size={16} color="inherit" /> : <ArrowForwardRounded />}
          sx={{
            py: 1.5,
            fontSize: 14,
            fontWeight: 700,
            borderRadius: 2.5,
            background: isCustomer
              ? "linear-gradient(135deg, #0D9488 0%, #1769AA 100%)"
              : "linear-gradient(135deg, #102A43 0%, #1769AA 100%)",
            "&:hover": { filter: "brightness(1.06)" },
          }}
        >
          {loading ? "Signing in…" : "Sign in"}
        </Button>

        <Divider />

        <Stack direction="row" sx={{ flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
          <Link
            href={audience === "customer" ? "/login/staff" : "/login/customer"}
            style={{ fontSize: 13, fontWeight: 700, color: "#1769AA", textDecoration: "none" }}
          >
            {audience === "customer" ? "Bank Officials Login →" : "Customer Banking Login →"}
          </Link>
          {audience === "staff" ? (
            <Link href="/signup" style={{ fontSize: 13, fontWeight: 700, color: "inherit", textDecoration: "none" }}>
              Register a new bank
            </Link>
          ) : (
            <Link href="/login" style={{ fontSize: 13, color: "inherit", textDecoration: "none", opacity: 0.78 }}>
              All login options
            </Link>
          )}
        </Stack>
      </Stack>
    </Box>
  );
}