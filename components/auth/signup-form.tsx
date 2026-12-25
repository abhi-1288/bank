"use client";

import { useState } from "react";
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
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import EmailRounded from "@mui/icons-material/EmailRounded";
import LockRounded from "@mui/icons-material/LockRounded";
import PersonRounded from "@mui/icons-material/PersonRounded";
import PhoneRounded from "@mui/icons-material/PhoneRounded";
import RadioButtonUncheckedRounded from "@mui/icons-material/RadioButtonUncheckedRounded";
import VisibilityOffRounded from "@mui/icons-material/VisibilityOffRounded";
import VisibilityRounded from "@mui/icons-material/VisibilityRounded";
import {
  evaluatePasswordPolicy,
  getClientPasswordMinLength,
  isStrongPasswordClient,
  passwordPolicyProgressClient,
} from "@/lib/auth/password-rules";
import { describeApiError } from "@/lib/http/client-error";

export function SignupForm() {
  const router = useRouter();
  // Initialize contactMode on client only to avoid hydration mismatch
  const [contactMode, setContactMode] = useState<"email" | "mobile">("email");
  const [displayName, setDisplayName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const minLength = getClientPasswordMinLength();
  const passwordRules = evaluatePasswordPolicy(password, minLength);
  const requirements = [
    { label: `${minLength}+ chars`, met: passwordRules[0].met },
    { label: "Max 200 chars", met: passwordRules[1].met },
    { label: "Lowercase", met: passwordRules[2].met },
    { label: "Uppercase", met: passwordRules[3].met },
    { label: "Number", met: passwordRules[4].met },
    { label: "Symbol", met: passwordRules[5].met },
  ];
  const metCount = requirements.filter((requirement) => requirement.met).length;
  const progress = passwordPolicyProgressClient(password, minLength);
  const strong = isStrongPasswordClient(password, minLength);
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!isStrongPasswordClient(password, minLength)) {
      setError("Password does not meet requirements. Please see the criteria below.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/v1/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          identifier: identifier.trim(),
          password,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(describeApiError(data, `Sign up failed (HTTP ${response.status}).`));
        return;
      }
      router.push(data.redirectTo ?? "/bank-admin/setup");
      router.refresh();
    } catch (cause) {
      setError(describeApiError(null, `Unable to reach the server: ${cause instanceof Error ? cause.message : String(cause)}`));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Box component="form" onSubmit={submit} noValidate={false}>
      <Stack spacing={2.5}>
        {error ? (
          <Alert severity="error" variant="outlined" sx={{ borderRadius: 2.5 }}>
            <AlertTitle sx={{ fontWeight: 700, fontSize: 13 }}>Sign up failed</AlertTitle>
            <Typography component="span" sx={{ display: "block", whiteSpace: "pre-wrap", wordBreak: "break-word", fontFamily: "var(--font-jetbrains-mono)", fontSize: 12 }}>
              {error}
            </Typography>
          </Alert>
        ) : null}

        <TextField
          fullWidth
          required
          id="displayName"
          label="Owner full name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          placeholder="e.g. Rajesh Kumar"
          autoComplete="name"
          slotProps={{
            htmlInput: { minLength: 2, maxLength: 120 },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <PersonRounded fontSize="small" color="action" />
                </InputAdornment>
              ),
            },
          }}
        />

        <Stack spacing={1.5}>
          <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
            <Tabs
              value={contactMode}
              onChange={(_, value: "email" | "mobile") => {
                setContactMode(value);
                setIdentifier("");
                setError(null);
              }}
              aria-label="Contact method"
              variant="fullWidth"
              sx={{
                minHeight: 40,
                "& .MuiTab-root": {
                  minHeight: 40,
                  py: 0.75,
                  textTransform: "none",
                  fontWeight: 700,
                  fontSize: 13,
                },
              }}
            >
              <Tab
                value="email"
                label="Use Email"
                icon={<EmailRounded sx={{ fontSize: 16 }} />}
                iconPosition="start"
              />
              <Tab
                value="mobile"
                label="Use Mobile"
                icon={<PhoneRounded sx={{ fontSize: 16 }} />}
                iconPosition="start"
              />
            </Tabs>
          </Box>

          <TextField
            key={contactMode}
            fullWidth
            required
            id="identifier"
            type={contactMode === "email" ? "email" : "tel"}
            label={contactMode === "email" ? "Email address" : "Mobile number"}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder={contactMode === "email" ? "owner@yourbank.com" : "+91 9876543210"}
            autoComplete={contactMode === "email" ? "email" : "tel"}
            helperText={
              contactMode === "email"
                ? "You can sign in with this email after creating your bank."
                : "Enter a 10–15 digit mobile number (optional +91 country code)."
            }
            slotProps={{
              htmlInput: {
                maxLength: 254,
                inputMode: contactMode === "email" ? "email" : "tel",
              },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    {contactMode === "email" ? (
                      <EmailRounded fontSize="small" color="action" />
                    ) : (
                      <PhoneRounded fontSize="small" color="action" />
                    )}
                  </InputAdornment>
                ),
              },
            }}
          />
        </Stack>

        <Divider />

        <Stack spacing={2}>
          <TextField
            fullWidth
            required
            id="password"
            label="Password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            slotProps={{
              htmlInput: { minLength: 8, maxLength: 200 },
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

          <Box
            aria-live="polite"
            sx={{
              p: 2,
              borderRadius: 2.5,
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "action.hover",
            }}
          >
            <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: "0.02em" }}>
                Password strength
              </Typography>
              <Typography variant="caption" sx={{ fontWeight: 700, color: strong ? "success.main" : "text.secondary" }}>
                {metCount} / {requirements.length} met
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={progress}
              color={strong ? "success" : "primary"}
              sx={{ height: 6, borderRadius: 99, mb: 1.5 }}
            />
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))" },
                gap: 0.75,
              }}
            >
              {requirements.map((requirement) => (
                <Chip
                  key={requirement.label}
                  size="small"
                  label={requirement.label}
                  color={requirement.met ? "success" : "default"}
                  variant={requirement.met ? "filled" : "outlined"}
                  icon={
                    requirement.met ? (
                      <CheckCircleRounded sx={{ fontSize: 14 }} />
                    ) : (
                      <RadioButtonUncheckedRounded sx={{ fontSize: 14 }} />
                    )
                  }
                  sx={{
                    width: "100%",
                    justifyContent: "flex-start",
                    fontSize: 11,
                    fontWeight: 600,
                    px: 0.25,
                  }}
                />
              ))}
            </Box>
          </Box>

          <TextField
            fullWidth
            required
            id="confirmPassword"
            label="Confirm password"
            type={showConfirm ? "text" : "password"}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            error={passwordsMismatch}
            helperText={passwordsMismatch ? "Passwords do not match." : undefined}
            slotProps={{
              htmlInput: { minLength: 8, maxLength: 200 },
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
                      onClick={() => setShowConfirm((s) => !s)}
                      aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                    >
                      {showConfirm ? <VisibilityOffRounded fontSize="small" /> : <VisibilityRounded fontSize="small" />}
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
            background: "linear-gradient(135deg, #102A43 0%, #1769AA 100%)",
            "&:hover": { filter: "brightness(1.06)" },
          }}
        >
          {loading ? "Creating account…" : "Continue to Bank Setup"}
        </Button>

        <Divider />

        <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center" }}>
          Already have an account?{" "}
          <Link href="/login" style={{ color: "#1769AA", fontWeight: 700, textDecoration: "none" }}>
            Sign in
          </Link>
        </Typography>
      </Stack>
    </Box>
  );
}
