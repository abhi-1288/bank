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
            transition: "background-color 160ms cubic-bezier(0.16, 1, 0.3, 1), border-color 160ms cubic-bezier(0.16, 1, 0.3, 1), color 160ms cubic-bezier(0.16, 1, 0.3, 1), transform 120ms ease",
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
            borderColor: isDark ? "#1f304b" : "#dbe3ee",
            boxShadow: isDark
              ? "0 1px 2px rgba(0,0,0,0.35), 0 4px 12px rgba(0,0,0,0.18)"
              : "0 1px 2px rgba(16,42,67,0.04), 0 1px 3px rgba(16,42,67,0.02)",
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
            transition: "border-color 160ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 160ms cubic-bezier(0.16, 1, 0.3, 1)",
            // MUI v9 + Emotion flattens all `variants` into one class (the last
            // variant always wins). Keep the default label position unless shrunk.
            "& .MuiInputLabel-root": {
              transform: "translate(14px, 16px) scale(1)",
              maxWidth: "calc(100% - 24px)",
              pointerEvents: "none",
              userSelect: "auto",
              zIndex: 1,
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
            border: `1px solid ${isDark ? "#1f304b" : "#dbe3ee"}`,
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            border: `1px solid ${isDark ? "#1f304b" : "#dbe3ee"}`,
            alignItems: "center",
          },
        },
      },
      MuiStepLabel: {
        styleOverrides: {
          label: {
            fontWeight: 500,
            fontSize: "0.8125rem",
            "&.Mui-active": {
              fontWeight: 600,
              color: isDark ? "#f1f5f9" : "#102A43",
            },
            "&.Mui-completed": {
              fontWeight: 500,
              color: isDark ? "#94a3b8" : "#475569",
            },
          },
        },
      },
      MuiStepConnector: {
        styleOverrides: {
          line: {
            borderColor: isDark ? "#1f304b" : "#dbe3ee",
          },
        },
      },
      MuiTableHead: {
        styleOverrides: {
          root: {
            "& .MuiTableCell-head": {
              fontWeight: 600,
              fontSize: "0.75rem",
              color: isDark ? "#94a3b8" : "#64748b",
              borderBottomColor: isDark ? "#1f304b" : "#dbe3ee",
            },
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottomColor: isDark ? "rgba(31, 48, 75, 0.7)" : "rgba(219, 227, 238, 0.7)",
          },
        },
      },
    },
  });
}
