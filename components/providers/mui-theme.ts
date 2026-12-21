"use client";

import { createTheme } from "@mui/material/styles";

export function buildBankMuiTheme(mode: "light" | "dark") {
  const isDark = mode === "dark";

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? "#3b82f6" : "#0b2545",
        light: isDark ? "#60a5fa" : "#134e9b",
        dark: isDark ? "#1d4ed8" : "#071a33",
        contrastText: "#ffffff",
      },
      secondary: {
        main: isDark ? "#2dd4bf" : "#0d9488",
        light: isDark ? "#5eead4" : "#14b8a6",
        dark: isDark ? "#0f766e" : "#0f766e",
        contrastText: isDark ? "#042f2e" : "#ffffff",
      },
      success: {
        main: isDark ? "#34d399" : "#059669",
      },
      warning: {
        main: isDark ? "#fbbf24" : "#d97706",
      },
      error: {
        main: isDark ? "#f87171" : "#dc2626",
      },
      background: {
        default: isDark ? "#08111f" : "#f2f5fa",
        paper: isDark ? "#0f1b2e" : "#ffffff",
      },
      text: {
        primary: isDark ? "#f1f5f9" : "#0f172a",
        secondary: isDark ? "#94a3b8" : "#4b5a70",
      },
      divider: isDark ? "#1f304b" : "#dce4f0",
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
                : "linear-gradient(135deg, #0b2545 0%, #134e9b 100%)",
              "&:hover": {
                background: isDark
                  ? "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)"
                  : "linear-gradient(135deg, #071a33 0%, #0f3d7a 100%)",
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
