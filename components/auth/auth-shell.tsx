"use client";

import Link from "next/link";
import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import AccountTreeRounded from "@mui/icons-material/AccountTreeRounded";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import BusinessRounded from "@mui/icons-material/BusinessRounded";
import CreditCardRounded from "@mui/icons-material/CreditCardRounded";
import DomainRounded from "@mui/icons-material/DomainRounded";
import KeyRounded from "@mui/icons-material/KeyRounded";
import LockClockRounded from "@mui/icons-material/LockClockRounded";
import LockRounded from "@mui/icons-material/LockRounded";
import PersonRounded from "@mui/icons-material/PersonRounded";
import PhoneAndroidRounded from "@mui/icons-material/PhoneAndroidRounded";
import ShieldRounded from "@mui/icons-material/ShieldRounded";
import VerifiedUserRounded from "@mui/icons-material/VerifiedUserRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { BankCard, BankLogo } from "@/components/banking/visual-assets";

const HERO_GRADIENT = "linear-gradient(145deg, #102A43 0%, #1769AA 62%, #0D9488 100%)";

const FEATURE_ROWS = {
  customer: [
    { Icon: AccountBalanceRounded, text: "Live account balances & linked deposits" },
    { Icon: PhoneAndroidRounded, text: "UPI & FASTag sandbox payments" },
    { Icon: CreditCardRounded, text: "Cards, FD/RD & loan servicing" },
    { Icon: ShieldRounded, text: "Session controls & dispute tracking" },
  ],
  staff: [
    { Icon: DomainRounded, text: "Bank Admin, Head Office & Branch desks" },
    { Icon: LockClockRounded, text: "15-minute inactivity timeout for staff" },
    { Icon: VerifiedUserRounded, text: "Maker-checker & tenant RBAC scoping" },
    { Icon: AccountTreeRounded, text: "Branch-isolated onboarding & cash desk" },
  ],
  signup: [
    { Icon: DomainRounded, text: "Auto-generated editable branch IFSC code" },
    { Icon: KeyRounded, text: "Bank-only secret code stored securely hashed" },
    { Icon: AccountBalanceRounded, text: "Custom account type codes & numbering" },
    { Icon: VerifiedUserRounded, text: "Clean PostgreSQL ledger ready for onboarding" },
  ],
} as const;

const COPY = {
  customer: {
    eyebrow: "Customer Banking Portal",
    heroTitle: "Personal & corporate banking made clear.",
    heroSubtitle:
      "Sign in with your bank code, home branch, bank secret code, account number, and password set by your branch employee.",
    heroFoot: "Dedicated Customer Banking Gateway",
    formTitle: "Customer Sign In",
    formSubtitle: "Verify your bank details and enter your account credentials.",
    accentColor: "#0D9488",
  },
  staff: {
    eyebrow: "Staff & Administration",
    heroTitle: "Secure core operations for bank owners & staff.",
    heroSubtitle:
      "Select your authorized portal, enter your bank code, choose your branch, and verify with your bank secret code.",
    heroFoot: "Dedicated Bank Officials Gateway",
    formTitle: "Bank Officials Sign In",
    formSubtitle: "Choose your portal, verify bank access, and sign in with your work credentials.",
    accentColor: "#1769AA",
  },
  signup: {
    eyebrow: "Bank Owner Onboarding",
    heroTitle: "Launch your bank workspace in minutes.",
    heroSubtitle:
      "Create your Bank Owner account with your email or mobile number. Next, configure your bank name, first branch, IFSC code, bank secret code, and account type codes.",
    heroFoot: "No preloaded dummy accounts or balances",
    formTitle: "Create your bank account",
    formSubtitle: "Sign up using your email or mobile number to start Bank Setup.",
    accentColor: "#1769AA",
  },
} as const;

export function AuthSplitShell({
  variant,
  children,
}: {
  variant: "customer" | "staff" | "signup";
  children: React.ReactNode;
}) {
  const copy = COPY[variant];
  const features = FEATURE_ROWS[variant];

  return (
    <Box
      component="main"
      sx={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        px: { xs: 2, sm: 3 },
        py: { xs: 4, sm: 6 },
        background:
          "radial-gradient(circle at 12% 18%, rgba(23,105,170,0.08), transparent 40%), radial-gradient(circle at 88% 82%, rgba(13,148,136,0.08), transparent 42%)",
      }}
    >
      <Container maxWidth="lg" disableGutters>
        <Paper
          elevation={0}
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "1.02fr 1fr" },
            borderRadius: 4,
            overflow: "hidden",
            border: "1px solid",
            borderColor: "divider",
            boxShadow: "0 20px 50px -24px rgba(16, 42, 67, 0.22)",
            bgcolor: "background.paper",
          }}
        >
          {/* Left Hero Column */}
          <Box
            component="section"
            sx={{
              display: { xs: "none", lg: "flex" },
              flexDirection: "column",
              justifyContent: "space-between",
              p: 6,
              color: "#FFFFFF",
              background: HERO_GRADIENT,
              position: "relative",
              overflow: "hidden",
              "&::before": {
                content: '""',
                position: "absolute",
                inset: 0,
                background:
                  "radial-gradient(circle at 80% 10%, rgba(255,255,255,0.14), transparent 45%), radial-gradient(circle at 15% 90%, rgba(13,148,136,0.32), transparent 50%)",
                pointerEvents: "none",
              },
            }}
          >
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", position: "relative", zIndex: 1 }}>
              <BankLogo initials="BA" size={42} />
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.02em" }}>
                  BANK APP
                </Typography>
                <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.78)" }}>
                  Multi-Bank Digital Core Platform
                </Typography>
              </Box>
            </Stack>

            <Stack spacing={3.5} sx={{ position: "relative", zIndex: 1, my: 5 }}>
              <Box>
                <Chip
                  label={copy.eyebrow}
                  size="small"
                  sx={{
                    mb: 2,
                    bgcolor: "rgba(255,255,255,0.14)",
                    color: "#CCFBF1",
                    fontWeight: 700,
                    fontSize: 11,
                    letterSpacing: "0.04em",
                    border: "1px solid rgba(255,255,255,0.18)",
                  }}
                />
                <Typography
                  variant="h4"
                  component="h1"
                  sx={{ fontWeight: 800, lineHeight: 1.18, letterSpacing: "-0.025em", maxWidth: 420 }}
                >
                  {copy.heroTitle}
                </Typography>
                <Typography variant="body2" sx={{ mt: 1.5, color: "rgba(255,255,255,0.82)", lineHeight: 1.65, maxWidth: 420 }}>
                  {copy.heroSubtitle}
                </Typography>
              </Box>

              {variant === "customer" ? (
                <Box sx={{ maxWidth: 340 }}>
                  <BankCard
                    bankName="DIGITAL BANKING"
                    type="DEBIT"
                    network="RuPay"
                    maskedNumber="4532  ••••  ••••  8841"
                    holderName="Valued Customer"
                    expiry="12/29"
                    status="PROTECTED"
                  />
                </Box>
              ) : null}

              <Stack spacing={1.25}>
                {features.map(({ Icon, text }) => (
                  <Stack
                    key={text}
                    direction="row"
                    spacing={1.5}
                    sx={{
                      alignItems: "center",
                      px: 2,
                      py: 1.25,
                      borderRadius: 2.5,
                      bgcolor: "rgba(255,255,255,0.09)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      backdropFilter: "blur(6px)",
                    }}
                  >
                    <Icon sx={{ fontSize: 18, color: "#5EEAD4" }} />
                    <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.92)", fontWeight: 500, fontSize: 13 }}>
                      {text}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Stack>

            <Typography variant="caption" sx={{ position: "relative", zIndex: 1, color: "rgba(255,255,255,0.68)" }}>
              {copy.heroFoot}
            </Typography>
          </Box>

          {/* Right Form Column */}
          <Box component="section" sx={{ p: { xs: 3, sm: 5 }, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <Box sx={{ mb: 3 }}>
              <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 2 }}>
                <Chip
                  label={copy.eyebrow}
                  size="small"
                  sx={{
                    fontWeight: 700,
                    fontSize: 11,
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                    bgcolor: variant === "customer" ? "rgba(13,148,136,0.12)" : "rgba(23,105,170,0.12)",
                    color: copy.accentColor,
                  }}
                />
                <Button
                  component={Link}
                  href="/login"
                  size="small"
                  color="inherit"
                  startIcon={<ArrowBackRounded fontSize="small" />}
                  sx={{ fontSize: 12, color: "text.secondary" }}
                >
                  All portals
                </Button>
              </Stack>
              <Typography variant="h5" component="h2" sx={{ fontWeight: 800, letterSpacing: "-0.02em" }}>
                {copy.formTitle}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, lineHeight: 1.55 }}>
                {copy.formSubtitle}
              </Typography>
            </Box>

            {children}
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}

export function LoginChooserView() {
  return (
    <Box
      component="main"
      sx={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        px: { xs: 2, sm: 3 },
        py: { xs: 5, sm: 8 },
        background:
          "radial-gradient(circle at 12% 18%, rgba(23,105,170,0.08), transparent 40%), radial-gradient(circle at 88% 82%, rgba(13,148,136,0.08), transparent 42%)",
      }}
    >
      <Container maxWidth="lg" disableGutters>
        <Stack spacing={3.5}>
          {/* Hero Banner */}
          <Paper
            elevation={0}
            sx={{
              p: { xs: 3.5, sm: 5 },
              borderRadius: 4,
              color: "#FFFFFF",
              background: HERO_GRADIENT,
              position: "relative",
              overflow: "hidden",
              boxShadow: "0 20px 44px -22px rgba(16, 42, 67, 0.35)",
              "&::before": {
                content: '""',
                position: "absolute",
                inset: 0,
                background:
                  "radial-gradient(circle at 85% 15%, rgba(255,255,255,0.16), transparent 40%)",
                pointerEvents: "none",
              },
            }}
          >
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={4}
              sx={{
                justifyContent: "space-between",
                alignItems: { xs: "flex-start", md: "center" },
                position: "relative",
                zIndex: 1,
              }}
            >
              <Box sx={{ maxWidth: 580 }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 2.5 }}>
                  <BankLogo initials="BA" size={44} />
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.1 }}>
                      BANK APP
                    </Typography>
                    <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.78)" }}>
                      Multi-Bank Digital Core Banking Platform
                    </Typography>
                  </Box>
                </Stack>
                <Typography
                  variant="h4"
                  component="h1"
                  sx={{ fontWeight: 800, letterSpacing: "-0.025em", lineHeight: 1.16, fontSize: { xs: 28, sm: 36 } }}
                >
                  Modern banking infrastructure, built for every desk.
                </Typography>
                <Typography variant="body2" sx={{ mt: 1.5, color: "rgba(255,255,255,0.84)", lineHeight: 1.65 }}>
                  Choose your dedicated workspace below. Customers and bank officials sign in through separate isolated gateways.
                </Typography>
              </Box>

              <Stack spacing={1.25} sx={{ width: { xs: "100%", md: 290 }, flexShrink: 0 }}>
                {[
                  { Icon: ShieldRounded, label: "Multi-tenant isolation & RBAC" },
                  { Icon: LockRounded, label: "Salted scrypt secrets & 15m staff lock" },
                  { Icon: VerifiedUserRounded, label: "Double-entry integer-paise ledger" },
                ].map(({ Icon, label }) => (
                  <Stack
                    key={label}
                    direction="row"
                    spacing={1.25}
                    sx={{
                      alignItems: "center",
                      px: 2,
                      py: 1.25,
                      borderRadius: 2.5,
                      bgcolor: "rgba(255,255,255,0.11)",
                      border: "1px solid rgba(255,255,255,0.16)",
                      backdropFilter: "blur(6px)",
                    }}
                  >
                    <Icon sx={{ fontSize: 18, color: "#5EEAD4" }} />
                    <Typography variant="caption" sx={{ color: "#FFFFFF", fontWeight: 600, fontSize: 12 }}>
                      {label}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Stack>
          </Paper>

          {/* Portal Selection Cards */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              gap: 2.5,
            }}
          >
            <Card
              elevation={0}
              sx={{
                borderRadius: 3.5,
                border: "1px solid",
                borderColor: "divider",
                transition: "transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease",
                "&:hover": {
                  transform: "translateY(-2px)",
                  borderColor: "#0D9488",
                  boxShadow: "0 16px 32px -18px rgba(13,148,136,0.35)",
                },
              }}
            >
              <CardActionArea
                component={Link}
                href="/login/customer"
                sx={{ p: 3.5, height: "100%", display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "space-between" }}
              >
                <Box>
                  <Box
                    sx={{
                      width: 50,
                      height: 50,
                      borderRadius: 3,
                      display: "grid",
                      placeItems: "center",
                      bgcolor: "rgba(13,148,136,0.12)",
                      color: "#0D9488",
                    }}
                  >
                    <PersonRounded sx={{ fontSize: 28 }} />
                  </Box>
                  <Typography variant="h6" component="h2" sx={{ mt: 2.5, fontWeight: 800, letterSpacing: "-0.015em" }}>
                    Customer Banking Login
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1, lineHeight: 1.6 }}>
                    Access your accounts, transfers, UPI &amp; FASTag sandbox, deposits, loans, cards, cheque books, statements, and profile.
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 3.5, color: "#0D9488" }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    Continue as Customer
                  </Typography>
                  <ArrowForwardRounded sx={{ fontSize: 18 }} />
                </Stack>
              </CardActionArea>
            </Card>

            <Card
              elevation={0}
              sx={{
                borderRadius: 3.5,
                border: "1px solid",
                borderColor: "divider",
                transition: "transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease",
                "&:hover": {
                  transform: "translateY(-2px)",
                  borderColor: "#1769AA",
                  boxShadow: "0 16px 32px -18px rgba(23,105,170,0.35)",
                },
              }}
            >
              <CardActionArea
                component={Link}
                href="/login/staff"
                sx={{ p: 3.5, height: "100%", display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "space-between" }}
              >
                <Box>
                  <Box
                    sx={{
                      width: 50,
                      height: 50,
                      borderRadius: 3,
                      display: "grid",
                      placeItems: "center",
                      bgcolor: "rgba(23,105,170,0.12)",
                      color: "#1769AA",
                    }}
                  >
                    <BusinessRounded sx={{ fontSize: 28 }} />
                  </Box>
                  <Typography variant="h6" component="h2" sx={{ mt: 2.5, fontWeight: 800, letterSpacing: "-0.015em" }}>
                    Bank Officials Login
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1, lineHeight: 1.6 }}>
                    For Bank Owners (Bank Admin), Head Office officials, Branch Managers, Tellers, and Platform Administrators.
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 3.5, color: "#1769AA" }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    Continue as Bank Official
                  </Typography>
                  <ArrowForwardRounded sx={{ fontSize: 18 }} />
                </Stack>
              </CardActionArea>
            </Card>
          </Box>

          {/* Bank Setup CTA Bar */}
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: 3.5,
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2.5}
              sx={{
                alignItems: { xs: "flex-start", sm: "center" },
                justifyContent: "space-between",
              }}
            >
              <Stack direction="row" spacing={2} sx={{ alignItems: "flex-start" }}>
                <Box
                  sx={{
                    width: 44,
                    height: 44,
                    borderRadius: 2.5,
                    display: "grid",
                    placeItems: "center",
                    bgcolor: "rgba(16,42,67,0.08)",
                    color: "#102A43",
                    flexShrink: 0,
                  }}
                >
                  <AccountBalanceRounded sx={{ fontSize: 22 }} />
                </Box>
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                    Setting up a new bank?
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, fontSize: 13 }}>
                    Create a Bank Owner account with your email or mobile number and configure your bank name, first branch, IFSC code, account types, and secret code.
                  </Typography>
                </Box>
              </Stack>
              <Divider orientation="vertical" flexItem sx={{ display: { xs: "none", sm: "block" } }} />
              <Button
                component={Link}
                href="/signup"
                variant="contained"
                size="large"
                endIcon={<ArrowForwardRounded />}
                sx={{
                  flexShrink: 0,
                  px: 3,
                  background: "linear-gradient(135deg, #102A43 0%, #1769AA 100%)",
                  "&:hover": { filter: "brightness(1.06)" },
                }}
              >
                Create Bank Account
              </Button>
            </Stack>
          </Paper>
        </Stack>
      </Container>
    </Box>
  );
}
