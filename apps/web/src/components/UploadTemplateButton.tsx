import { useRef, useState } from "react";
import { Button, type ButtonProps, CircularProgress } from "@mui/material";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import type { MedallionTemplateExport } from "../utils/downloadTemplate";
import { parseMedallionTemplateFile } from "../utils/downloadTemplate";

type UploadTemplateButtonProps = Omit<ButtonProps, "onClick"> & {
  onImported: (template: MedallionTemplateExport) => void;
  onError?: (message: string) => void;
  label?: string;
};

export function UploadTemplateButton({
  onImported,
  onError,
  label = "Upload template",
  disabled,
  ...buttonProps
}: UploadTemplateButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;

    setLoading(true);
    try {
      const result = await parseMedallionTemplateFile(file);
      if (!result.ok) {
        onError?.(result.error);
        return;
      }
      onImported(result.data);
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <Button
        variant="outlined"
        startIcon={loading ? <CircularProgress size={16} /> : <UploadFileIcon />}
        disabled={disabled || loading}
        onClick={() => inputRef.current?.click()}
        {...buttonProps}
      >
        {loading ? "Loading…" : label}
      </Button>
    </>
  );
}
