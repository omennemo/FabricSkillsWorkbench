import { Button, type ButtonProps } from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import type { MedallionProjectConfig } from "@fabric-workbench/medallion-template";
import { downloadMedallionTemplate } from "../utils/downloadTemplate";

type DownloadTemplateButtonProps = Omit<ButtonProps, "onClick"> & {
  config: MedallionProjectConfig;
  runSettings?: {
    runtime: "local" | "cloud";
    model?: string;
    cloud?: { repoUrl: string; branch?: string };
  };
  runId?: string;
  approval?: {
    selectedRecommendationIds: string[];
    proceededAt?: string;
  };
  label?: string;
};

export function DownloadTemplateButton({
  config,
  runSettings,
  runId,
  approval,
  label = "Download template",
  ...buttonProps
}: DownloadTemplateButtonProps) {
  return (
    <Button
      variant="outlined"
      startIcon={<DownloadIcon />}
      onClick={() =>
        downloadMedallionTemplate(config, {
          runSettings,
          runId,
          approval,
        })
      }
      {...buttonProps}
    >
      {label}
    </Button>
  );
}
