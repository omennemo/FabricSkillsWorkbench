import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Card,
  CardContent,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
  Alert,
  Paper,
  alpha,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import {
  defaultMedallionConfig,
  medallionProjectConfigSchema,
  type MedallionProjectConfig,
} from "@fabric-workbench/medallion-template";
import { useWorkbench } from "../context/WorkbenchContext";
import { startMedallionRun } from "../api/client";
import { DownloadTemplateButton } from "../components/DownloadTemplateButton";
import { UploadTemplateButton } from "../components/UploadTemplateButton";
import { fabricBrand } from "../theme/fabricTheme";
import type { MedallionTemplateExport } from "../utils/downloadTemplate";
import {
  BronzeStep,
  GoldStep,
  OrchestrationStep,
  ProjectStep,
  ReviewStep,
  SilverStep,
} from "../components/wizard/StepForms";

const steps = [
  "Project & Deployment",
  "Bronze Layer",
  "Silver Layer",
  "Gold Layer",
  "Orchestration",
  "Review & Submit",
];

export function MedallionWizardPage() {
  const navigate = useNavigate();
  const {
    runtime,
    setRuntime,
    cloudRepoUrl,
    setCloudRepoUrl,
    cloudBranch,
    setCloudBranch,
    model,
    setModel,
  } = useWorkbench();
  const [activeStep, setActiveStep] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const methods = useForm<MedallionProjectConfig>({
    resolver: zodResolver(medallionProjectConfigSchema),
    defaultValues: defaultMedallionConfig,
    mode: "onBlur",
  });

  const config = methods.watch();
  const runSettings = {
    runtime,
    model,
    ...(runtime === "cloud" ? { cloud: { repoUrl: cloudRepoUrl, branch: cloudBranch } } : {}),
  };

  const handleNext = async () => {
    const fieldsByStep: (keyof MedallionProjectConfig | `${string}.${string}`)[][] = [
      ["projectName", "environment", "deploymentMode"],
      ["bronze"],
      ["silver"],
      ["gold"],
      ["orchestration"],
      [],
    ];

    if (activeStep < fieldsByStep.length) {
      const valid = await methods.trigger(fieldsByStep[activeStep] as never);
      if (!valid) return;
    }

    setActiveStep((s) => Math.min(s + 1, steps.length - 1));
  };

  const handleBack = () => setActiveStep((s) => Math.max(s - 1, 0));

  const handleImportTemplate = (template: MedallionTemplateExport) => {
    setSubmitError(null);
    methods.reset(template.config);
    setActiveStep(0);

    if (template.runSettings) {
      setRuntime(template.runSettings.runtime);
      if (template.runSettings.model) setModel(template.runSettings.model);
      if (template.runSettings.runtime === "cloud" && template.runSettings.cloud) {
        setCloudRepoUrl(template.runSettings.cloud.repoUrl);
        setCloudBranch(template.runSettings.cloud.branch ?? "main");
      } else if (template.runSettings.runtime === "local") {
        setCloudRepoUrl("");
        setCloudBranch("main");
      }
    }

    setImportMessage(`Loaded template for “${template.config.projectName}”. Review each step before submitting.`);
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    const valid = await methods.trigger();
    if (!valid) return;

    if (runtime === "cloud" && !cloudRepoUrl) {
      setSubmitError("Cloud runtime requires a repository URL in the cloud settings panel.");
      return;
    }

    setSubmitting(true);
    try {
      const body = {
        config: methods.getValues(),
        runtime,
        model,
        ...(runtime === "cloud"
          ? { cloud: { repoUrl: cloudRepoUrl, branch: cloudBranch } }
          : {}),
      };
      const { id } = await startMedallionRun(body);
      navigate(`/runs/${id}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to start run");
    } finally {
      setSubmitting(false);
    }
  };

  const renderStep = () => {
    switch (activeStep) {
      case 0:
        return <ProjectStep />;
      case 1:
        return <BronzeStep />;
      case 2:
        return <SilverStep />;
      case 3:
        return <GoldStep />;
      case 4:
        return <OrchestrationStep />;
      case 5:
        return <ReviewStep config={config} />;
      default:
        return null;
    }
  };

  return (
    <Box>
      <Paper
        elevation={0}
        sx={{
          mb: 4,
          p: { xs: 2.5, md: 3 },
          borderRadius: 2,
          border: "1px solid",
          borderColor: "divider",
          background: (theme) =>
            theme.palette.mode === "light"
              ? `linear-gradient(135deg, ${alpha(fabricBrand, 0.08)} 0%, ${alpha("#0078d4", 0.04)} 100%)`
              : `linear-gradient(135deg, ${alpha(fabricBrand, 0.18)} 0%, ${alpha("#0078d4", 0.08)} 100%)`,
        }}
      >
        <Typography variant="overline" color="primary" sx={{ fontWeight: 700, letterSpacing: 1.5 }}>
          E2E Medallion Architecture
        </Typography>
        <Typography variant="h4" sx={{ fontWeight: 700, mt: 0.5, mb: 1 }}>
          Lakehouse planning template
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 640, mb: 2 }}>
          Configure Bronze, Silver, and Gold layers — then generate an implementation plan
          reviewed by a Senior Staff Engineer sub-agent via Cursor SDK.
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          <UploadTemplateButton
            onImported={handleImportTemplate}
            onError={(message) => {
              setImportMessage(null);
              setSubmitError(message);
            }}
          />
        </Box>
      </Paper>

      {importMessage && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => setImportMessage(null)}>
          {importMessage}
        </Alert>
      )}

      {runtime === "cloud" && (
        <Card sx={{ mb: 3, border: "1px solid", borderColor: "divider" }} elevation={0}>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
              Cloud runtime settings
            </Typography>
            <CloudSettingsInline />
          </CardContent>
        </Card>
      )}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "280px 1fr" },
          gap: 3,
          alignItems: "start",
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: 2,
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 2,
            position: { lg: "sticky" },
            top: 88,
          }}
        >
          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 2, px: 1 }}>
            Progress
          </Typography>
          <Stepper activeStep={activeStep} orientation="vertical" nonLinear>
            {steps.map((label, index) => (
              <Step key={label} completed={index < activeStep}>
                <StepLabel
                  sx={{
                    "& .MuiStepLabel-label": {
                      fontWeight: index === activeStep ? 600 : 400,
                      fontSize: "0.875rem",
                    },
                  }}
                >
                  {label}
                </StepLabel>
              </Step>
            ))}
          </Stepper>
        </Paper>

        <Box sx={{ minWidth: 0, width: "100%" }}>
          <FormProvider {...methods}>{renderStep()}</FormProvider>

          {submitError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {submitError}
            </Alert>
          )}

          <Paper
            elevation={0}
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mt: 3,
              p: 2,
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: "background.paper",
            }}
          >
            <Button
              disabled={activeStep === 0}
              onClick={handleBack}
              startIcon={<ArrowBackIcon />}
            >
              Back
            </Button>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              <DownloadTemplateButton
                config={config}
                runSettings={runSettings}
                size="small"
              />
              {activeStep < steps.length - 1 ? (
              <Button variant="contained" onClick={handleNext} endIcon={<ArrowForwardIcon />}>
                Continue
              </Button>
            ) : (
              <Button
                variant="contained"
                onClick={handleSubmit}
                disabled={submitting}
                startIcon={<AutoAwesomeIcon />}
                sx={{ px: 3 }}
              >
                {submitting ? "Starting…" : "Generate Plan"}
              </Button>
            )}
            </Box>
          </Paper>
        </Box>
      </Box>
    </Box>
  );
}

function CloudSettingsInline() {
  const { cloudRepoUrl, setCloudRepoUrl, cloudBranch, setCloudBranch, model, setModel } =
    useWorkbench();

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr auto auto" }, gap: 2 }}>
      <TextField
        label="Repository URL"
        value={cloudRepoUrl}
        onChange={(e) => setCloudRepoUrl(e.target.value)}
        placeholder="https://github.com/org/repo"
        fullWidth
      />
      <TextField
        label="Branch"
        value={cloudBranch}
        onChange={(e) => setCloudBranch(e.target.value)}
        sx={{ minWidth: 140 }}
      />
      <FormControl sx={{ minWidth: 180 }}>
        <InputLabel>Model</InputLabel>
        <Select value={model} label="Model" onChange={(e) => setModel(e.target.value)}>
          <MenuItem value="composer-2.5">composer-2.5</MenuItem>
          <MenuItem value="auto">auto</MenuItem>
        </Select>
      </FormControl>
    </Box>
  );
}
