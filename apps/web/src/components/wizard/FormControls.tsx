import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Box, MenuItem, TextField, Tooltip, type TextFieldProps } from "@mui/material";
import type { ReactNode } from "react";

/** Shared props so every text field and select renders at the same height. */
export const uniformFieldProps = {
  size: "small" as const,
  variant: "outlined" as const,
  fullWidth: true,
  margin: "dense" as const,
};

type FieldWithInfoProps = {
  info?: string;
};

function FieldLabel({ label, info }: { label: ReactNode; info?: string }) {
  if (!info) return <>{label}</>;

  return (
    <Box
      component="span"
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
    >
      <Box component="span">{label}</Box>
      <Tooltip
        title={info}
        arrow
        placement="top"
        enterDelay={200}
        describeChild
        slotProps={{
          tooltip: {
            sx: {
              maxWidth: 300,
              fontSize: "0.8125rem",
              lineHeight: 1.5,
              py: 1,
              px: 1.5,
            },
          },
        }}
      >
        <Box
          component="span"
          role="img"
          aria-label="More information"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            color: "text.secondary",
            cursor: "help",
            "&:hover": { color: "primary.main" },
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <InfoOutlinedIcon sx={{ fontSize: 15 }} />
        </Box>
      </Tooltip>
    </Box>
  );
}

function resolveLabel(label: TextFieldProps["label"], info?: string) {
  if (!info || label == null) return label;
  return <FieldLabel label={label} info={info} />;
}

export function FormTextField({ label, info, ...props }: TextFieldProps & FieldWithInfoProps) {
  return (
    <TextField
      {...uniformFieldProps}
      label={resolveLabel(label, info)}
      {...props}
    />
  );
}

type FormSelectFieldProps = Omit<TextFieldProps, "select"> &
  FieldWithInfoProps & {
    children: ReactNode;
  };

export function FormSelectField({
  children,
  label,
  info,
  ...props
}: FormSelectFieldProps) {
  return (
    <TextField
      {...uniformFieldProps}
      select
      label={resolveLabel(label, info)}
      {...props}
    >
      {children}
    </TextField>
  );
}

export function FormMenuItem({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  return <MenuItem value={value}>{children}</MenuItem>;
}
