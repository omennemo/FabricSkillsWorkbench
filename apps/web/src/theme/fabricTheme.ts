import { createTheme, type ThemeOptions } from "@mui/material/styles";
import {
  teamsLightTheme,
  teamsDarkTheme,
  type Theme as FluentTheme,
} from "@fluentui/react-theme";

const fabricBrand = "#117865";
const fabricBrandDark = "#0E6B5A";
const fabricBrandLight = "#1A9B82";

const layerAccents = {
  bronze: "#CD7F32",
  silver: "#8A8D93",
  gold: "#C4A035",
};

function mapFluentToMui(fluent: FluentTheme, mode: "light" | "dark"): ThemeOptions {
  return {
    palette: {
      mode,
      primary: {
        main: fabricBrand,
        dark: fabricBrandDark,
        light: fabricBrandLight,
        contrastText: "#ffffff",
      },
      secondary: {
        main: fluent.colorNeutralForeground2,
      },
      background: {
        default: fluent.colorNeutralBackground1,
        paper: fluent.colorNeutralBackground2,
      },
      text: {
        primary: fluent.colorNeutralForeground1,
        secondary: fluent.colorNeutralForeground2,
      },
      divider: fluent.colorNeutralStroke1,
      error: { main: fluent.colorPaletteRedForeground1 ?? "#d13438" },
      warning: { main: fluent.colorPaletteDarkOrangeForeground1 ?? "#ca5010" },
      success: { main: fabricBrand },
      info: { main: fluent.colorPaletteBlueForeground2 ?? "#0078d4" },
    },
    typography: {
      fontFamily: '"Segoe UI Variable", "Segoe UI", system-ui, -apple-system, sans-serif',
      h1: { fontWeight: 600, fontSize: "2rem" },
      h2: { fontWeight: 600, fontSize: "1.5rem" },
      h3: { fontWeight: 600, fontSize: "1.25rem" },
      h4: { fontWeight: 600, fontSize: "1.125rem" },
      h5: { fontWeight: 600, fontSize: "1rem" },
      h6: { fontWeight: 600, fontSize: "0.875rem" },
      button: { textTransform: "none", fontWeight: 600 },
    },
    shape: { borderRadius: 4 },
    spacing: 4,
    components: {
      MuiButton: {
        styleOverrides: {
          root: { borderRadius: 4 },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 4,
            border: `1px solid ${fluent.colorNeutralStroke2}`,
            boxShadow:
              mode === "light"
                ? "0 1.6px 3.6px rgba(0,0,0,0.13), 0 0.3px 0.9px rgba(0,0,0,0.11)"
                : "0 1.6px 3.6px rgba(0,0,0,0.4)",
          },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundColor: fluent.colorNeutralBackground2,
            color: fluent.colorNeutralForeground1,
            borderBottom: `1px solid ${fluent.colorNeutralStroke1}`,
            boxShadow: "none",
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: fluent.colorNeutralBackground2,
            borderRight: `1px solid ${fluent.colorNeutralStroke1}`,
          },
        },
      },
      MuiTextField: {
        defaultProps: {
          variant: "outlined",
          size: "small",
          margin: "dense",
        },
        styleOverrides: {
          root: {
            "& .MuiOutlinedInput-root": {
              borderRadius: 4,
            },
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 4,
          },
        },
      },
      MuiStepLabel: {
        styleOverrides: {
          label: { fontSize: "0.875rem" },
        },
      },
    },
  };
}

export function createFabricTheme(mode: "light" | "dark") {
  const fluent = mode === "light" ? teamsLightTheme : teamsDarkTheme;
  return createTheme(mapFluentToMui(fluent, mode));
}

export { layerAccents, fabricBrand };
