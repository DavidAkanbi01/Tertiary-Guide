import { createTheme, alpha, type Theme } from "@mui/material/styles";

export const BRAND_NAVY = "#102A43";
export const BRAND_NAVY_HOVER = "#193B5C";
export const BRAND_NAVY_TINT = "#E1E7EE";
export const BRAND_BURGUNDY = "#6D1F3A";
export const BRAND_BURGUNDY_HOVER = "#58182E";
export const BRAND_BURGUNDY_TINT = "#F3E3E8";

export const BRAND_NAVY_DARK = "#152D4A";
export const BRAND_NAVY_DARK_HOVER = "#1F4168";
export const BRAND_BURGUNDY_DARK = "#822446";
export const BRAND_BURGUNDY_DARK_HOVER = "#9B2C54";

export function createAppTheme(mode: "light" | "dark"): Theme {
  const isDark = mode === "dark";

  return createTheme({
    palette: {
      mode,
      primary: isDark
        ? {
            main: "#90CAF9",
            light: "#BBDEFB",
            dark: BRAND_NAVY_DARK,
            contrastText: "#0B121C",
          }
        : {
            main: BRAND_NAVY,
            light: "#1E466E",
            dark: "#0A1C2E",
            contrastText: "#FFFFFF",
          },
      secondary: isDark
        ? {
            main: "#F48FB1",
            light: "#F8BBD0",
            dark: BRAND_BURGUNDY_DARK,
            contrastText: "#0B121C",
          }
        : {
            main: BRAND_BURGUNDY,
            light: "#912D50",
            dark: "#4E1529",
            contrastText: "#FFFFFF",
          },
      background: isDark
        ? { default: "#0B121C", paper: "#121D2C" }
        : { default: "#F7F5F2", paper: "#FFFFFF" },
      text: isDark
        ? { primary: "#E5ECF4", secondary: "#98A8BD" }
        : { primary: "#1F2933", secondary: "#52606D" },
      divider: isDark ? "#223248" : "#E4DFD7",
    },
    typography: {
      fontFamily:
        'var(--font-plus-jakarta), "Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
      h1: { fontWeight: 800, letterSpacing: "-0.025em" },
      h2: { fontWeight: 800, letterSpacing: "-0.02em" },
      h3: { fontWeight: 800, letterSpacing: "-0.015em" },
      h4: { fontWeight: 800 },
      h5: { fontWeight: 700 },
      h6: { fontWeight: 700 },
      button: { textTransform: "none", fontWeight: 700 },
    },
    shape: {
      borderRadius: 12,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: { scrollBehavior: "smooth" },
          body: {
            WebkitFontSmoothing: "antialiased",
            transition: "background-color 220ms ease, color 220ms ease",
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: "none",
          },
        },
      },
      MuiCard: {
        defaultProps: {
          variant: "outlined",
        },
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: 16,
            borderColor: theme.palette.divider,
            transition:
              "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease, border-color 220ms ease",
            "&:hover": {
              borderColor: isDark
                ? alpha("#90CAF9", 0.35)
                : alpha(BRAND_NAVY, 0.3),
              boxShadow: isDark
                ? "0 14px 30px -10px rgba(0, 0, 0, 0.55)"
                : "0 12px 26px -10px rgba(16, 42, 67, 0.14)",
            },
          }),
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 10,
            minHeight: 40,
            paddingLeft: 16,
            paddingRight: 16,
          },
          sizeLarge: {
            minHeight: 46,
            paddingLeft: 22,
            paddingRight: 22,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderColor: theme.palette.divider,
            padding: "14px 16px",
          }),
        },
      },
      MuiAccordion: {
        defaultProps: {
          variant: "outlined",
          disableGutters: true,
        },
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: "14px !important",
            borderColor: theme.palette.divider,
            overflow: "hidden",
            "&::before": { display: "none" },
          }),
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: 12,
          },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: ({ theme }) => ({
            backgroundImage: "none",
            backgroundColor: isDark
              ? alpha("#0B121C", 0.94)
              : alpha("#F7F5F2", 0.94),
            backdropFilter: "blur(10px)",
            borderBottom: `1px solid ${theme.palette.divider}`,
          }),
        },
      },
    },
  });
}
