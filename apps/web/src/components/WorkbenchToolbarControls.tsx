import {
  Box,
  Chip,
  FormControl,
  IconButton,
  MenuItem,
  Select,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from "@mui/material";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import CloudIcon from "@mui/icons-material/Cloud";
import ComputerIcon from "@mui/icons-material/Computer";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import type { RuntimeMode } from "@fabric-workbench/medallion-template";
import { fabricBrand } from "../theme/fabricTheme";

const fabricBrandDark = "#0E6B5A";
import { useWorkbench } from "../context/WorkbenchContext";

const RUNTIME_OPTIONS: {
  value: RuntimeMode;
  label: string;
  icon: React.ReactNode;
}[] = [
  { value: "local", label: "Local", icon: <ComputerIcon sx={{ fontSize: 16 }} /> },
  { value: "cloud", label: "Cloud", icon: <CloudIcon sx={{ fontSize: 16 }} /> },
];

const MODEL_OPTIONS = ["composer-2.5", "auto"];

function RuntimePillSwitcher({
  value,
  onChange,
}: {
  value: RuntimeMode;
  onChange: (value: RuntimeMode) => void;
}) {
  const theme = useTheme();

  return (
    <Box
      role="group"
      aria-label="Agent runtime"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        p: 0.375,
        gap: 0.375,
        borderRadius: 999,
        bgcolor: alpha(theme.palette.text.primary, theme.palette.mode === "light" ? 0.04 : 0.08),
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      {RUNTIME_OPTIONS.map((option) => {
        const selected = value === option.value;
        return (
          <Box
            key={option.value}
            component="button"
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={selected}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              px: 1.5,
              py: 0.625,
              border: "none",
              borderRadius: 999,
              cursor: "pointer",
              fontFamily: "inherit",
              fontSize: "0.8125rem",
              fontWeight: 600,
              lineHeight: 1.2,
              color: selected ? "#fff" : "text.secondary",
              bgcolor: selected ? fabricBrand : "transparent",
              boxShadow: selected
                ? `0 1px 3px ${alpha(fabricBrand, 0.35)}`
                : "none",
              transition: theme.transitions.create(
                ["background-color", "color", "box-shadow"],
                { duration: 180 },
              ),
              "&:hover": {
                bgcolor: selected ? fabricBrandDark : alpha(theme.palette.text.primary, 0.06),
                color: selected ? "#fff" : "text.primary",
              },
              "&:focus-visible": {
                outline: `2px solid ${alpha(fabricBrand, 0.5)}`,
                outlineOffset: 2,
              },
            }}
          >
            {option.icon}
            {option.label}
          </Box>
        );
      })}
    </Box>
  );
}

function ModelPillSelect() {
  const theme = useTheme();
  const { model, setModel } = useWorkbench();

  return (
    <FormControl
      size="small"
      sx={{
        minWidth: { xs: 0, md: 148 },
        display: { xs: "none", md: "flex" },
      }}
    >
      <Select
        value={model}
        onChange={(e) => setModel(e.target.value)}
        displayEmpty
        renderValue={(selected) => (
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <AutoAwesomeIcon sx={{ fontSize: 16, color: fabricBrand }} />
            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: "0.8125rem" }}>
              {selected}
            </Typography>
          </Box>
        )}
        sx={{
          borderRadius: 999,
          bgcolor: alpha(theme.palette.text.primary, theme.palette.mode === "light" ? 0.02 : 0.06),
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: "divider",
            borderRadius: 999,
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: alpha(fabricBrand, 0.45),
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: fabricBrand,
            borderWidth: 1,
          },
          "& .MuiSelect-select": {
            py: 0.75,
            px: 1.5,
            pr: "32px !important",
          },
        }}
      >
        {MODEL_OPTIONS.map((option) => (
          <MenuItem key={option} value={option} sx={{ fontSize: "0.875rem" }}>
            {option}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

function ThemePillToggle() {
  const theme = useTheme();
  const { colorMode, toggleColorMode } = useWorkbench();

  return (
    <Tooltip title={colorMode === "light" ? "Dark mode" : "Light mode"}>
      <IconButton
        onClick={toggleColorMode}
        size="small"
        aria-label="Toggle theme"
        sx={{
          borderRadius: 999,
          border: "1px solid",
          borderColor: "divider",
          bgcolor: alpha(theme.palette.text.primary, theme.palette.mode === "light" ? 0.02 : 0.06),
          width: 36,
          height: 36,
          "&:hover": {
            bgcolor: alpha(fabricBrand, 0.08),
            borderColor: alpha(fabricBrand, 0.3),
          },
        }}
      >
        {colorMode === "light" ? (
          <Brightness4Icon sx={{ fontSize: 18 }} />
        ) : (
          <Brightness7Icon sx={{ fontSize: 18 }} />
        )}
      </IconButton>
    </Tooltip>
  );
}

export function WorkbenchToolbarControls() {
  const theme = useTheme();
  const { runtime, setRuntime } = useWorkbench();

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: { xs: 1, sm: 1.25 },
        flexShrink: 0,
        px: { xs: 1, sm: 1.25 },
        py: 0.75,
        borderRadius: 3,
        bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "light" ? 0.65 : 0.4),
        border: "1px solid",
        borderColor: alpha(theme.palette.divider, 0.9),
        boxShadow:
          theme.palette.mode === "light"
            ? `0 1px 2px ${alpha(theme.palette.common.black, 0.04)}`
            : `0 1px 2px ${alpha(theme.palette.common.black, 0.2)}`,
      }}
    >
      <Chip
        label="Fabric"
        size="small"
        sx={{
          display: { xs: "none", sm: "flex" },
          height: 28,
          borderRadius: 999,
          fontWeight: 700,
          fontSize: "0.7rem",
          letterSpacing: 0.3,
          bgcolor: alpha(fabricBrand, 0.1),
          color: fabricBrand,
          border: `1px solid ${alpha(fabricBrand, 0.22)}`,
          "& .MuiChip-label": { px: 1.25 },
        }}
      />

      <RuntimePillSwitcher value={runtime} onChange={setRuntime} />
      <ModelPillSelect />
      <ThemePillToggle />
    </Box>
  );
}
