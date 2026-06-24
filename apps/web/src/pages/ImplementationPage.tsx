import { useCallback, useEffect, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  Paper,
  Typography,
  alpha,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ReplayIcon from "@mui/icons-material/Replay";
import StopIcon from "@mui/icons-material/Stop";
import {
  cancelImplementation,
  fetchRun,
  startImplementation,
  subscribeImplementationStream,
  type ImplementationLogEntry,
  type ImplementationStatus,
  type RunStatus,
  type ImplementationStreamEvent,
} from "../api/client";
import { ImplementationLogPanel } from "../components/ImplementationLogPanel";
import { fabricBrand } from "../theme/fabricTheme";

const statusLabels: Record<ImplementationStatus["status"], string> = {
  idle: "Not started",
  running: "Implementing",
  complete: "Complete",
  error: "Error",
  cancelled: "Cancelled",
  cleaning: "Cleaning up",
};

const statusColors: Record<
  ImplementationStatus["status"],
  "default" | "primary" | "success" | "error" | "warning"
> = {
  idle: "default",
  running: "primary",
  complete: "success",
  error: "error",
  cancelled: "warning",
  cleaning: "warning",
};

function applyImplementationEvent(
  event: ImplementationStreamEvent,
  setters: {
    setLog: React.Dispatch<React.SetStateAction<string>>;
    setEntries: React.Dispatch<React.SetStateAction<ImplementationLogEntry[]>>;
    setStatus: React.Dispatch<React.SetStateAction<ImplementationStatus["status"]>>;
    setRun: React.Dispatch<React.SetStateAction<RunStatus | null>>;
    setError: React.Dispatch<React.SetStateAction<string | undefined>>;
  },
) {
  if (event.type === "implementation-status") setters.setStatus(event.status);
  if (event.type === "implementation-chunk") setters.setLog((log) => log + event.text);
  if (event.type === "implementation-entry") {
    setters.setEntries((entries) => {
      const exists = entries.some((e) => e.id === event.entry.id);
      if (exists) return entries;
      return [...entries, event.entry];
    });
  }
  if (event.type === "implementation-complete") {
    setters.setRun(event.status);
    setters.setLog(event.status.implementation?.log ?? "");
    setters.setEntries(event.status.implementation?.entries ?? []);
    setters.setStatus("complete");
    setters.setError(undefined);
  }
  if (event.type === "implementation-error") {
    setters.setError(event.message);
    if (event.message.includes("stopped") || event.message.includes("cancelled")) {
      setters.setStatus("cancelled");
    }
  }
}

export function ImplementationPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [run, setRun] = useState<RunStatus | null>(null);
  const [log, setLog] = useState("");
  const [entries, setEntries] = useState<ImplementationLogEntry[]>([]);
  const [status, setStatus] = useState<ImplementationStatus["status"]>("idle");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [stopDialogOpen, setStopDialogOpen] = useState(false);
  const [cleanupOnStop, setCleanupOnStop] = useState(true);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  const attachStream = useCallback((runId: string) => {
    unsubscribeRef.current?.();
    unsubscribeRef.current = subscribeImplementationStream(runId, (event) =>
      applyImplementationEvent(event, { setLog, setEntries, setStatus, setRun, setError }),
    );
  }, []);

  useEffect(() => {
    if (!id) return;

    let cancelled = false;

    async function load(runId: string) {
      try {
        const initial = await fetchRun(runId);
        if (cancelled) return;

        setRun(initial);
        const impl = initial.implementation;
        setLog(impl?.log ?? "");
        setEntries(impl?.entries ?? []);
        setStatus(impl?.status ?? "idle");
        setError(impl?.error);
        setLoading(false);

        if (impl?.status === "running" || impl?.status === "cleaning") {
          attachStream(runId);
        }
      } catch {
        if (!cancelled) {
          setError("Failed to load run");
          setLoading(false);
        }
      }
    }

    void load(id);
    return () => {
      cancelled = true;
      unsubscribeRef.current?.();
    };
  }, [id, attachStream]);

  const handleStart = async () => {
    if (!id || starting) return;

    setStarting(true);
    setError(undefined);
    setLog("");
    setEntries([]);
    setStatus("running");

    attachStream(id);

    try {
      await startImplementation(id);
      const updated = await fetchRun(id);
      setRun(updated);
    } catch (err) {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      setError(err instanceof Error ? err.message : "Failed to start implementation");
      setStatus("error");
    } finally {
      setStarting(false);
    }
  };

  const handleStop = async () => {
    if (!id || stopping) return;

    setStopping(true);
    setStopDialogOpen(false);

    try {
      const updated = await cancelImplementation(id, cleanupOnStop);
      setRun(updated);
      setLog(updated.implementation?.log ?? log);
      setEntries(updated.implementation?.entries ?? entries);
      setStatus(updated.implementation?.status ?? "cancelled");
      setError(updated.implementation?.error);

      if (cleanupOnStop && updated.implementation?.status === "cleaning") {
        attachStream(id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to stop deployment");
    } finally {
      setStopping(false);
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

  const projectName =
    run && typeof run.config === "object" && run.config && "projectName" in run.config
      ? String((run.config as { projectName: string }).projectName)
      : "Medallion project";

  const showStart =
    status === "idle" || status === "error" || status === "cancelled";
  const isActive = status === "running" || status === "cleaning";
  const createdCount = run?.implementation?.createdResources?.length ?? 0;

  return (
    <Box>
      <Button
        component={RouterLink}
        to={`/runs/${id}/setup`}
        startIcon={<ArrowBackIcon />}
        size="small"
        sx={{ mb: 2 }}
      >
        Back to setup
      </Button>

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
              ? `linear-gradient(135deg, ${alpha(fabricBrand, 0.06)} 0%, transparent 55%)`
              : `linear-gradient(135deg, ${alpha(fabricBrand, 0.14)} 0%, transparent 55%)`,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Fabric implementation
          </Typography>
          <Chip label={statusLabels[status]} color={statusColors[status]} size="small" />
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {projectName} — agent executes workspaces, lakehouses, notebooks, and pipelines via
          Fabric REST API and the e2e-medallion-architecture skill.
        </Typography>
        {run?.runtime === "local" && (
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
            Local runtime requires <code>az login</code> on the API host with Fabric permissions.
          </Typography>
        )}
      </Paper>

      {error && status !== "running" && (
        <Alert
          severity={status === "cancelled" ? "warning" : "error"}
          sx={{ mb: 2 }}
          action={
            showStart ? (
              <Button color="inherit" size="small" onClick={handleStart} disabled={starting}>
                Retry
              </Button>
            ) : undefined
          }
        >
          {error}
        </Alert>
      )}

      {status === "complete" && (
        <Alert severity="success" sx={{ mb: 2 }}>
          Fabric implementation finished. Review the log below for created resources and validation
          results.
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 2,
          minHeight: 480,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Box
          sx={{
            px: 2,
            py: 1.5,
            borderBottom: "1px solid",
            borderColor: "divider",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
          }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Implementation log
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {showStart && (
              <Button
                variant="contained"
                startIcon={status === "error" || status === "cancelled" ? <ReplayIcon /> : undefined}
                onClick={handleStart}
                disabled={starting || isActive}
              >
                {starting
                  ? "Starting…"
                  : status === "error" || status === "cancelled"
                    ? "Retry implementation"
                    : "Start Fabric implementation"}
              </Button>
            )}
            {status === "running" || status === "cleaning" ? (
              <Button
                variant="outlined"
                color="warning"
                startIcon={<StopIcon />}
                onClick={() => setStopDialogOpen(true)}
                disabled={stopping}
              >
                {stopping ? "Stopping…" : status === "cleaning" ? "Stop cleanup" : "Stop deployment"}
              </Button>
            ) : null}
            {isActive && <CircularProgress size={22} />}
          </Box>
        </Box>
        <Box sx={{ flex: 1, overflow: "auto" }}>
          {isActive && entries.length === 0 && !log ? (
            <Box sx={{ p: 2 }}>
              <Typography color="text.secondary">Agent is executing in Fabric…</Typography>
            </Box>
          ) : (
            <ImplementationLogPanel log={log} entries={entries} isRunning={isActive} />
          )}
        </Box>
      </Paper>

      {status === "complete" && (
        <Box sx={{ mt: 2, display: "flex", gap: 1 }}>
          <Button component={RouterLink} to={`/runs/${id}`} variant="outlined">
            View plan & review
          </Button>
          <Button variant="outlined" onClick={() => navigate("/")}>
            New plan
          </Button>
        </Box>
      )}

      <Dialog open={stopDialogOpen} onClose={() => setStopDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Stop Fabric deployment?</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            This will cancel the running agent. Any in-progress Fabric API calls may still complete
            on the server.
          </DialogContentText>
          <FormControlLabel
            control={
              <Checkbox
                checked={cleanupOnStop}
                onChange={(e) => setCleanupOnStop(e.target.checked)}
              />
            }
            label="Delete resources created during this run"
          />
          {createdCount > 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ ml: 4, mt: 0.5 }}>
              {createdCount} resource{createdCount === 1 ? "" : "s"} tracked so far (workspaces,
              lakehouses, notebooks, pipelines).
            </Typography>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ ml: 4, mt: 0.5 }}>
              No tracked resources yet — cleanup will run if any are logged before stop completes.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStopDialogOpen(false)}>Keep running</Button>
          <Button onClick={handleStop} color="warning" variant="contained" disabled={stopping}>
            Stop deployment
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
