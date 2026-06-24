import { Box } from "@mui/material";

export function PageContainer({
  children,
  maxWidth = 1120,
}: {
  children: React.ReactNode;
  maxWidth?: number;
}) {
  return (
    <Box
      sx={{
        width: "100%",
        maxWidth,
        mx: "auto",
      }}
    >
      {children}
    </Box>
  );
}
