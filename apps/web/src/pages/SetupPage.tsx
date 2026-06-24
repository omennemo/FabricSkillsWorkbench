import { useEffect, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Paper,
  Typography,
  alpha,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import {
  medallionProjectConfigSchema,
  parseReviewMarkdown,
  type MedallionProjectConfig,
} from "@fabric-workbench/medallion-template";
import { fetchRun, startImplementation } from "../api/client";
import { DownloadTemplateButton } from "../components/DownloadTemplateButton";
import { fabricBrand } from "../theme/fabricTheme";
import { buildSetupPhases } from "../utils/setupPhases";

export function SetupPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [loadError, setLoadError] = useState<string>();
  const [startError, setStartError] = useState<string>();
  const [projectName, setProjectName] = useState("");
  const [config, setConfig] = useState<MedallionProjectConfig | null>(null);
  const [runMeta, setRunMeta] = useState<{
    runId: string;
    runtime: "local" | "cloud";
    model?: string;
    cloud?: { repoUrl: string; branch?: string };
    approval?: { selectedRecommendationIds: string[]; proceededAt?: string };
  } | null>(null);
  const [phases, setPhases] = useState<ReturnType<typeof buildSetupPhases>>([]);
  const [includedRecommendations, setIncludedRecommendations] = useState<
    { id: string; title: string; priority: string }[]
  >([]);
  const [implementationStatus, setImplementationStatus] = useState<
    "idle" | "running" | "complete" | "error" | "cancelled" | "cleaning" | undefined
  >();

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    async function load() {
      try {
        const run = await fetchRun(id!);
        if (cancelled) return;

        const configParsed = medallionProjectConfigSchema.safeParse(run.config);
        if (!configParsed.success) {
          setLoadError("Invalid project configuration on this run.");
          setLoading(false);
          return;
        }

        setProjectName(configParsed.data.projectName);
        setConfig(configParsed.data);
        setRunMeta({
          runId: run.id,
          runtime: run.runtime,
          model: run.model,
          cloud: run.cloud,
          approval: run.approval,
        });
        setPhases(buildSetupPhases(configParsed.data));

        const parsedReview = parseReviewMarkdown(run.review);
        const selectedIds =
          run.approval?.selectedRecommendationIds ??
          parsedReview.recommendations.map((r) => r.id);

        setIncludedRecommendations(
          parsedReview.recommendations
            .filter((r) => selectedIds.includes(r.id))
            .map((r) => ({ id: r.id, title: r.title, priority: r.priority })),
        );
        setImplementationStatus(run.implementation?.status);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setLoadError("Failed to load run");
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleStartImplementation = async () => {
    if (!id || starting) return;

    setStarting(true);
    setStartError(undefined);

    try {
      if (
        implementationStatus === "running" ||
        implementationStatus === "cleaning" ||
        implementationStatus === "complete" ||
        implementationStatus === "error" ||
        implementationStatus === "cancelled"
      ) {
        navigate(`/runs/${id}/implementation`);
        return;
      }
      await startImplementation(id);
      navigate(`/runs/${id}/implementation`);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "Failed to start implementation");
    } finally {
      setStarting(false);
    }
  };

  if (!id) return <Typography>Invalid run ID</Typography>;

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (loadError) {
    return (
      <Paper sx={{ p: 3, border: "1px solid", borderColor: "error.main" }}>
        <Typography color="error">{loadError}</Typography>
      </Paper>
    );
  }

  return (
    <Box>
      <Button
        component={RouterLink}
        to={`/runs/${id}`}
        startIcon={<ArrowBackIcon />}
        size="small"
        sx={{ mb: 2 }}
      >
        Back to review
      </Button>

      <Paper
        elevation={0}
        sx={{
          mb: 3,
          p: { xs: 2, sm: 3 },
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 2,
          background: (theme) =>
            theme.palette.mode === "light"
              ? `linear-gradient(135deg, ${alpha(fabricBrand, 0.06)} 0%, transparent 55%)`
              : `linear-gradient(135deg, ${alpha(fabricBrand, 0.14)} 0%, transparent 55%)`,
        }}
      >
        <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
          Medallion setup
        </Typography>
        <Typography variant="h4" sx={{ fontWeight: 700, mt: 0.5 }}>
          {projectName}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 720 }}>
          Execute the implementation plan in Fabric. Work through each phase in order,
          incorporating the recommendations you selected during review.
        </Typography>
        {config && runMeta && (
          <Box sx={{ mt: 2 }}>
            <DownloadTemplateButton
              config={config}
              runSettings={{
                runtime: runMeta.runtime,
                model: runMeta.model,
                cloud: runMeta.cloud,
              }}
              runId={runMeta.runId}
              approval={runMeta.approval}
            />
          </Box>
        )}
      </Paper>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1fr 340px" },
          gap: 3,
          alignItems: "start",
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {phases.map((phase, index) => (
            <Card
              key={phase.id}
              elevation={0}
              sx={{ border: "1px solid", borderColor: "divider" }}
            >
              <CardContent>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
                  <Box
                    sx={{
                      width: 32,
                      height: 32,
                      borderRadius: "50%",
                      bgcolor: alpha(phase.layerColor, 0.15),
                      color: phase.layerColor,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 700,
                      fontSize: "0.875rem",
                    }}
                  >
                    {index + 1}
                  </Box>
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {phase.title}
                  </Typography>
                </Box>
                <List dense disablePadding>
                  {phase.steps.map((step) => (
                    <ListItem key={step} disableGutters sx={{ py: 0.75 }}>
                      <ListItemIcon sx={{ minWidth: 32 }}>
                        <RadioButtonUncheckedIcon fontSize="small" color="disabled" />
                      </ListItemIcon>
                      <ListItemText
                        primary={step}
                        primaryTypographyProps={{ variant: "body2" }}
                      />
                    </ListItem>
                  ))}
                </List>
              </CardContent>
            </Card>
          ))}
        </Box>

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
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
            Included recommendations
          </Typography>
          {includedRecommendations.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No recommendations selected. Return to the review to choose items to include.
            </Typography>
          ) : (
            <List dense disablePadding>
              {includedRecommendations.map((rec) => (
                <ListItem key={rec.id} disableGutters sx={{ py: 0.75, alignItems: "flex-start" }}>
                  <ListItemIcon sx={{ minWidth: 28, mt: 0.25 }}>
                    <CheckCircleOutlineIcon fontSize="small" color="success" />
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 0.25 }}>
                        <Chip label={rec.priority} size="small" sx={{ height: 20, fontSize: "0.65rem" }} />
                        <Typography variant="body2" fontWeight={600}>
                          {rec.title}
                        </Typography>
                      </Box>
                    }
                  />
                </ListItem>
              ))}
            </List>
          )}

          <Divider sx={{ my: 2 }} />

          {startError && (
            <Typography variant="body2" color="error" sx={{ mb: 1.5 }}>
              {startError}
            </Typography>
          )}

          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
            Uses the e2e-medallion-architecture skill with agent mode. Ensure{" "}
            <code>az login</code> is active on the API host and workspace permissions are configured.
          </Typography>

          <Button
            variant="contained"
            fullWidth
            startIcon={<PlayArrowIcon />}
            onClick={handleStartImplementation}
            disabled={starting || implementationStatus === "running" || implementationStatus === "cleaning"}
            sx={{ mb: 1 }}
          >
            {starting
              ? "Starting…"
              : implementationStatus === "complete"
                ? "View implementation log"
                : implementationStatus === "error" || implementationStatus === "cancelled"
                  ? "Retry implementation"
                  : implementationStatus === "running"
                    ? "Implementation in progress…"
                    : implementationStatus === "cleaning"
                      ? "Cleanup in progress…"
                      : "Start Fabric implementation"}
          </Button>
          {(implementationStatus === "running" || implementationStatus === "cleaning") && (
            <Button
              component={RouterLink}
              to={`/runs/${id}/implementation`}
              fullWidth
              size="small"
              sx={{ mb: 1 }}
            >
              Open live log
            </Button>
          )}
        </Paper>
      </Box>
    </Box>
  );
}
