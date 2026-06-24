import { useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  IconButton,
  Paper,
  Skeleton,
  Tooltip,
  Typography,
  alpha,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import ComputerIcon from "@mui/icons-material/Computer";
import CloudIcon from "@mui/icons-material/Cloud";
import TagIcon from "@mui/icons-material/Tag";
import ReplayIcon from "@mui/icons-material/Replay";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ReactMarkdown from "react-markdown";
import { medallionProjectConfigSchema } from "@fabric-workbench/medallion-template";
import type { RunPhase, RunStatus } from "../api/client";
import { DownloadTemplateButton } from "./DownloadTemplateButton";
import { fabricBrand } from "../theme/fabricTheme";
import { ReviewAccordionPanel } from "./ReviewAccordionPanel";

const phaseLabels: Record<RunPhase, string> = {
  planning: "Planning",
  reviewing: "Reviewing",
  complete: "Complete",
  error: "Error",
};

const phaseColors: Record<RunPhase, "default" | "primary" | "success" | "error" | "warning"> = {
  planning: "primary",
  reviewing: "warning",
  complete: "success",
  error: "error",
};

function formatRunTime(iso?: string) {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return null;
  }
}

function RunHeader({
  runId,
  run,
  phase,
  onRetry,
  retrying,
  onProceed,
  proceeding,
}: {
  runId: string;
  run: RunStatus | null;
  phase: RunPhase;
  onRetry?: () => void;
  retrying?: boolean;
  onProceed?: () => void;
  proceeding?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const startedAt = formatRunTime(run?.createdAt);
  const parsedConfig = run ? medallionProjectConfigSchema.safeParse(run.config) : null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(runId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{
        mb: 3,
        p: { xs: 2, sm: 2.5 },
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 2,
        background: (theme) =>
          theme.palette.mode === "light"
            ? `linear-gradient(135deg, ${alpha(fabricBrand, 0.04)} 0%, transparent 60%)`
            : `linear-gradient(135deg, ${alpha(fabricBrand, 0.12)} 0%, transparent 60%)`,
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "stretch", sm: "flex-start" },
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              Run Output
            </Typography>
            <Chip label={phaseLabels[phase]} color={phaseColors[phase]} size="small" />
          </Box>

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1,
              mt: 1.5,
            }}
          >
            <Tooltip title={runId} placement="bottom-start">
              <Chip
                icon={<TagIcon sx={{ fontSize: "16px !important" }} />}
                label={runId.slice(0, 8)}
                size="small"
                variant="outlined"
                sx={{
                  fontFamily: "ui-monospace, monospace",
                  fontSize: "0.75rem",
                  maxWidth: "100%",
                }}
              />
            </Tooltip>
            <Tooltip title={copied ? "Copied" : "Copy run ID"}>
              <IconButton size="small" onClick={handleCopy} aria-label="Copy run ID">
                {copied ? (
                  <CheckIcon fontSize="small" color="success" />
                ) : (
                  <ContentCopyIcon fontSize="small" />
                )}
              </IconButton>
            </Tooltip>

            {run?.runtime && (
              <Chip
                size="small"
                variant="outlined"
                icon={
                  run.runtime === "local" ? (
                    <ComputerIcon sx={{ fontSize: "16px !important" }} />
                  ) : (
                    <CloudIcon sx={{ fontSize: "16px !important" }} />
                  )
                }
                label={run.runtime === "local" ? "Local agent" : "Cloud agent"}
              />
            )}

            {run?.model && (
              <Chip size="small" variant="outlined" label={run.model} />
            )}

            {startedAt && (
              <Typography variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
                Started {startedAt}
              </Typography>
            )}
          </Box>
        </Box>

        <Box sx={{ display: "flex", gap: 1, flexShrink: 0, alignSelf: { xs: "flex-start", sm: "center" } }}>
          {phase === "complete" && onProceed && (
            <Button
              variant="contained"
              size="small"
              endIcon={<ArrowForwardIcon />}
              onClick={onProceed}
              disabled={proceeding}
            >
              {run?.approval?.proceededAt ? "Continue setup" : "Proceed with setup"}
            </Button>
          )}
          {phase === "error" && onRetry && (
            <Button
              variant="contained"
              size="small"
              color="primary"
              startIcon={<ReplayIcon />}
              onClick={onRetry}
              disabled={retrying}
            >
              {retrying ? "Retrying…" : "Retry run"}
            </Button>
          )}
          {parsedConfig?.success && run && (
            <DownloadTemplateButton
              config={parsedConfig.data}
              runSettings={{
                runtime: run.runtime,
                model: run.model,
                cloud: run.cloud,
              }}
              runId={runId}
              approval={run.approval}
              size="small"
            />
          )}
          <Button
            variant="outlined"
            size="small"
            href="/"
            startIcon={<AddIcon />}
          >
            New plan
          </Button>
        </Box>
      </Box>
    </Paper>
  );
}

function MarkdownPanel({
  title,
  content,
  accent,
  loading,
}: {
  title: string;
  content: string;
  accent?: string;
  loading?: boolean;
}) {
  return (
    <Card
      elevation={0}
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <CardContent sx={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 480 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 2, gap: 1 }}>
          {accent && (
            <Box sx={{ width: 4, height: 24, bgcolor: accent, borderRadius: 1 }} />
          )}
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
        </Box>
        <Box
          sx={{
            flex: 1,
            overflow: "auto",
            typography: "body2",
            "& h1, & h2, & h3": { mt: 2, mb: 1 },
            "& ul, & ol": { pl: 3 },
            "& p": { mb: 1 },
            "& code": {
              bgcolor: "action.hover",
              px: 0.5,
              borderRadius: 0.5,
              fontSize: "0.85em",
            },
          }}
        >
          {loading && !content ? (
            <>
              <Skeleton height={24} />
              <Skeleton height={24} />
              <Skeleton height={24} width="80%" />
            </>
          ) : content ? (
            <ReactMarkdown>{content}</ReactMarkdown>
          ) : (
            <Typography color="text.secondary">Waiting for output…</Typography>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}

export function RunView({
  runId,
  run,
  phase,
  plan,
  review,
  error,
  onRetry,
  retrying,
  onProceed,
  proceeding,
  selectedRecommendationIds,
  onRecommendationSelectionChange,
}: {
  runId: string;
  run: RunStatus | null;
  phase: RunPhase;
  plan: string;
  review: string;
  error?: string;
  onRetry?: () => void;
  retrying?: boolean;
  onProceed?: () => void;
  proceeding?: boolean;
  selectedRecommendationIds: string[];
  onRecommendationSelectionChange: (ids: string[]) => void;
}) {
  const isPlanning = phase === "planning";
  const isReviewing = phase === "reviewing";
  const canProceed = phase === "complete";

  return (
    <Box sx={{ pb: canProceed ? 10 : 0 }}>
      <RunHeader
        runId={runId}
        run={run}
        phase={phase}
        onRetry={onRetry}
        retrying={retrying}
        onProceed={onProceed}
        proceeding={proceeding}
      />

      {error && (
        <Paper
          elevation={0}
          sx={{
            mb: 3,
            p: 2,
            borderRadius: 2,
            border: "1px solid",
            borderColor: "error.main",
            bgcolor: (theme) => alpha(theme.palette.error.main, 0.06),
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              alignItems: { xs: "stretch", sm: "center" },
              justifyContent: "space-between",
              gap: 2,
            }}
          >
            <Typography color="error" variant="body2" sx={{ fontWeight: 500 }}>
              {error}
            </Typography>
            {onRetry && (
              <Button
                variant="outlined"
                color="error"
                size="small"
                startIcon={<ReplayIcon />}
                onClick={onRetry}
                disabled={retrying}
                sx={{ flexShrink: 0, alignSelf: { xs: "flex-start", sm: "center" } }}
              >
                {retrying ? "Retrying…" : "Retry run"}
              </Button>
            )}
          </Box>
        </Paper>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <MarkdownPanel
            title="Implementation Plan"
            content={plan}
            accent="#117865"
            loading={isPlanning}
          />
        </Grid>
        <Grid item xs={12} md={6}>
          <ReviewAccordionPanel
            review={review}
            loading={isReviewing || (phase === "planning" && !review)}
            selectedRecommendationIds={selectedRecommendationIds}
            onSelectionChange={onRecommendationSelectionChange}
          />
        </Grid>
      </Grid>

      {canProceed && onProceed && (
        <Paper
          elevation={8}
          sx={{
            position: "fixed",
            bottom: 0,
            left: { xs: 0, sm: 272 },
            right: 0,
            px: { xs: 2, sm: 3, md: 4 },
            py: 1.5,
            borderTop: "1px solid",
            borderColor: "divider",
            bgcolor: "background.paper",
            zIndex: (theme) => theme.zIndex.appBar - 1,
          }}
        >
          <Box
            sx={{
              maxWidth: 1080,
              mx: "auto",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
              flexWrap: "wrap",
            }}
          >
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Ready to implement in Fabric
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {selectedRecommendationIds.length} recommendation
                {selectedRecommendationIds.length === 1 ? "" : "s"} selected to include in setup
              </Typography>
            </Box>
            <Button
              variant="contained"
              size="large"
              endIcon={<ArrowForwardIcon />}
              onClick={onProceed}
              disabled={proceeding}
            >
              {run?.approval?.proceededAt ? "Continue setup" : "Proceed with setup"}
            </Button>
          </Box>
        </Paper>
      )}
    </Box>
  );
}
