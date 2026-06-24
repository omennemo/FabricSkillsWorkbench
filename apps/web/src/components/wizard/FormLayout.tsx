import { Box, Card, Typography, alpha } from "@mui/material";
import { layerAccents, fabricBrand } from "../../theme/fabricTheme";

const CONTENT_PX = 3;

export function StepCard({
  title,
  subtitle,
  layer,
  children,
}: {
  title: string;
  subtitle: string;
  layer?: "bronze" | "silver" | "gold";
  children: React.ReactNode;
}) {
  const accent = layer ? layerAccents[layer] : fabricBrand;

  return (
    <Card
      elevation={0}
      sx={{
        border: "1px solid",
        borderColor: "divider",
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          display: "flex",
          borderBottom: "1px solid",
          borderColor: "divider",
          bgcolor: (theme) =>
            theme.palette.mode === "light"
              ? alpha(accent, 0.06)
              : alpha(accent, 0.12),
        }}
      >
        <Box sx={{ width: 4, flexShrink: 0, bgcolor: accent }} />
        <Box sx={{ flex: 1, px: CONTENT_PX, py: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 600, fontSize: "1.125rem", lineHeight: 1.3 }}>
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {subtitle}
          </Typography>
        </Box>
      </Box>
      <Box sx={{ px: CONTENT_PX, py: CONTENT_PX }}>{children}</Box>
    </Card>
  );
}

export function FormFields({ children }: { children: React.ReactNode }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5, width: "100%" }}>
      {children}
    </Box>
  );
}

export function FormRow({
  children,
  columns = "1fr",
}: {
  children: React.ReactNode;
  columns?: string | { xs?: string; sm?: string; md?: string };
}) {
  const gridCols =
    typeof columns === "string"
      ? { xs: "1fr", md: columns }
      : { xs: columns.xs ?? "1fr", sm: columns.sm, md: columns.md ?? columns.sm ?? "1fr" };

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: gridCols,
        gap: 2.5,
        width: "100%",
        alignItems: "start",
        "& > *": { minWidth: 0 },
      }}
    >
      {children}
    </Box>
  );
}
