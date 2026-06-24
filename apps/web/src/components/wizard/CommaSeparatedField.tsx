import { TextField, type TextFieldProps } from "@mui/material";
import { useFormContext } from "react-hook-form";
import { FormTextField, uniformFieldProps } from "./FormControls";

type CommaSeparatedFieldProps = Omit<TextFieldProps, "name"> & {
  name: string;
  info?: string;
};

export function CommaSeparatedField({ name, info, label, ...props }: CommaSeparatedFieldProps) {
  const { watch, setValue } = useFormContext();
  const value = watch(name) as string[] | undefined;

  if (info) {
    return (
      <FormTextField
        {...props}
        info={info}
        label={label}
        value={(value ?? []).join(", ")}
        onChange={(e) => {
          const parts = e.target.value
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          setValue(name, parts, { shouldValidate: true, shouldDirty: true });
        }}
      />
    );
  }

  return (
    <TextField
      {...uniformFieldProps}
      {...props}
      label={label}
      value={(value ?? []).join(", ")}
      onChange={(e) => {
        const parts = e.target.value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        setValue(name, parts, { shouldValidate: true, shouldDirty: true });
      }}
    />
  );
}
