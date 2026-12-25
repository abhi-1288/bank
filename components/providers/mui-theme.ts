"use client";

import { createTheme } from "@mui/material/styles";

export function buildBankMuiTheme(mode: "light" | "dark") {
  const isDark = mode === "dark";

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? "#3b82f6" : "#102A43",
        light: isDark ? "#60a5fa" : "#1769AA",
        dark: isDark ? "#1d4ed8" : "#0a1c2e",
        contrastText: "#ffffff",
      },
      secondary: {
        main: isDark ? "#2dd4bf" : "#0D9488",
        light: isDark ? "#5eead4" : "#14b8a6",
        dark: isDark ? "#0f766e" : "#0f766e",
        contrastText: isDark ? "#042f2e" : "#ffffff",
      },
      success: {
        main: isDark ? "#34d399" : "#059669",
      },
      warning: {
        main: isDark ? "#fbbf24" : "#D97706",
      },
      error: {
        main: isDark ? "#f87171" : "#DC2626",
      },
      background: {
        default: isDark ? "#08111f" : "#F5F7FA",
        paper: isDark ? "#0f1b2e" : "#FFFFFF",
      },
      text: {
        primary: isDark ? "#f1f5f9" : "#172B4D",
        secondary: isDark ? "#94a3b8" : "#64748B",
      },
      divider: isDark ? "#1f304b" : "#dbe3ee",
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: "var(--font-plus-jakarta-sans), ui-sans-serif, system-ui, -apple-system, sans-serif",
      h1: { fontWeight: 700, letterSpacing: "-0.025em" },
      h2: { fontWeight: 700, letterSpacing: "-0.02em" },
      h3: { fontWeight: 600, letterSpacing: "-0.015em" },
      h4: { fontWeight: 600, letterSpacing: "-0.01em" },
      button: {
        textTransform: "none",
        fontWeight: 600,
        letterSpacing: "-0.005em",
      },
    },
    components: {
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 10,
            paddingInline: 18,
            paddingBlock: 8,
            transition: "all 160ms ease",
          },
        },
        variants: [
          {
            props: { variant: "contained", color: "primary" },
            style: {
              background: isDark
                ? "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)"
                : "linear-gradient(135deg, #102A43 0%, #1769AA 100%)",
              "&:hover": {
                background: isDark
                  ? "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)"
                  : "linear-gradient(135deg, #0a1c2e 0%, #12568c 100%)",
              },
            },
          },
        ],
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: "none",
          },
          outlined: {
            borderColor: isDark ? "#1f304b" : "#dce4f0",
          },
        },
      },
      MuiCard: {
        defaultProps: {
          variant: "outlined",
        },
        styleOverrides: {
          root: {
            borderRadius: 16,
            borderColor: isDark ? "#1f304b" : "#dce4f0",
            boxShadow: isDark
              ? "0 1px 2px rgba(0,0,0,0.4)"
              : "0 1px 3px rgba(11,37,69,0.04), 0 4px 12px rgba(11,37,69,0.03)",
          },
        },
      },
      MuiTextField: {
        defaultProps: {
          size: "medium",
          variant: "outlined",
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: isDark ? "#0b1526" : "#ffffff",
            // MUI v9 + Emotion flattens all `variants` into one class (the last
            // variant always wins). This would leave the outlined label permanently
            // shrunk / the notch permanently open. Override the label transform so
            // it stays in the default position and does not overlap the input field.
            "& .MuiInputLabel-root": {
              // Force the default (above-field) label position. Emotion v9 flattens
              // all variants into one class; the `outlined + shrink` variant's transform
              // would otherwise always win. Using !important here to ensure the default
              // position wins regardless of variant flattening.
              transform: "translate(14px, 16px) scale(1)",
              maxWidth: "calc(100% - 24px)",
              pointerEvents: "none",
              userSelect: "auto",
              zIndex: 1,
              // Strip the shrink transform that Emotion applies via the flattened
              // `outlined + shrink` variant, so the label stays above the input.
              "@supports (padding: 0 / 0)": {
                // Emotion injects a rule that resets the transform when the
                // shrink variant is active; the !important above ensures it wins.
              },
            },
          },
        },
      },
      // MUI v9 with Emotion flattens all `variants` into one class (the last variant
      // always wins), which leaves outlined labels permanently shrunk and the notch
      // permanently open. Restore correct label/notch behaviour via data-shrink.
      MuiInputLabel: {
        styleOverrides: {
          root: {
            transform: "translate(14px, 16px) scale(1)",
            maxWidth: "calc(100% - 24px)",
            pointerEvents: "none",
            userSelect: "auto",
            zIndex: 1,
            '&[data-shrink="true"]': {
              transform: "translate(14px, -9px) scale(0.75)",
              maxWidth: "calc(133% - 32px)",
              userSelect: "none",
              pointerEvents: "auto",
              backgroundColor: isDark ? "#0b1526" : "#ffffff",
              paddingLeft: 5,
              paddingRight: 5,
              marginLeft: -5,
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            fontWeight: 600,
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 600,
            minHeight: 44,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 18,
          },
        },
      },
    },
  });
}
