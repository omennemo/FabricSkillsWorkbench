import { useMemo, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  LinearProgress,
  Typography,
  alpha,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import HourglassTopIcon from "@mui/icons-material/HourglassTop";
import {
  parseImplementationLog,
  type ImplementationLogEntry,
  type ImplementationPhase,
} from "@fabric-workbench/medallion-template";

const PHASE_LABELS: Record<ImplementationPhase, string> = {
  foundation: "Foundation & workspaces",
  bronze: "Bronze layer",
  silver: "Silver layer",
  gold: "Gold layer",
  orchestration: "Pipeline orchestration",
  summary: "Summary",
  cleanup: "Cleanup",
  other: "Other",
};

const PHASE_COLORS: Record<ImplementationPhase, string> = {
  foundation: "#0078D4",
  bronze: "#CD7F32",
  silver: "#8A8D93",
  gold: "#C4A035",
  orchestration: "#117865",
  summary: "#5C2D91",
  cleanup: "#D13438",
  other: "#605E5C",
};

function StatusIcon({ status }: { status: ImplementationLogEntry["status"] }) {
  switch (status) {
    case "success":
      return <CheckCircleIcon fontSize="small" color="success" />;
    case "error":
      return <ErrorIcon fontSize="small" color="error" />;
    case "warning":
      return <WarningAmberIcon fontSize="small" color="warning" />;
    case "in_progress":
      return <HourglassTopIcon fontSize="small" color="primary" />;
    default:
      return <InfoOutlinedIcon fontSize="small" color="action" />;
  }
}

function formatTime(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function groupByPhase(entries: ImplementationLogEntry[]) {
  const groups = new Map<ImplementationPhase, ImplementationLogEntry[]>();
  for (const entry of entries) {
    const phase = (entry.phase as ImplementationPhase) ?? "other";
    const list = groups.get(phase) ?? [];
    list.push(entry);
    groups.set(phase, list);
  }
  return groups;
}

export function ImplementationLogPanel({
  log,
  entries: entriesProp,
  isRunning,
}: {
  log: string;
  entries?: ImplementationLogEntry[];
  isRunning?: boolean;
}) {
  const entries = useMemo(() => {
    if (entriesProp && entriesProp.length > 0) return entriesProp;
    return parseImplementationLog(log);
  }, [entriesProp, log]);

  const groups = useMemo(() => groupByPhase(entries), [entries]);
  const phaseOrder = Object.keys(PHASE_LABELS) as ImplementationPhase[];
  const activePhases = phaseOrder.filter((phase) => groups.has(phase));

  const [expanded, setExpanded] = useState<string | false>(() =>
    activePhases.length > 0 ? activePhases[activePhases.length - 1] : false,
  );

  if (entries.length === 0) {
    return (
      <Box sx={{ p: 2 }}>
        {isRunning ? (
          <>
            <LinearProgress sx={{ mb: 2 }} />
            <Typography color="text.secondary">Waiting for structured log entries…</Typography>
          </>
        ) : (
          <Typography color="text.secondary">No log entries yet.</Typography>
        )}
      </Box>
    );
  }

  return (
    <Box sx={{ p: 1 }}>
      {isRunning && <LinearProgress sx={{ mb: 1 }} />}
      {activePhases.map((phase) => {
        const phaseEntries = groups.get(phase) ?? [];
        const hasError = phaseEntries.some((e) => e.status === "error");
        const hasInProgress = phaseEntries.some((e) => e.status === "in_progress");
        const allSuccess = phaseEntries.every((e) => e.status === "success" || e.status === "info");

        return (
          <Accordion
            key={phase}
            expanded={expanded === phase}
            onChange={(_, isExpanded) => setExpanded(isExpanded ? phase : false)}
            disableGutters
            elevation={0}
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "8px !important",
              mb: 1,
              "&:before": { display: "none" },
            }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flex: 1, pr: 1 }}>
                <Box
                  sx={{
                    width: 8,
                    height: 24,
                    borderRadius: 1,
                    bgcolor: PHASE_COLORS[phase],
                    flexShrink: 0,
                  }}
                />
                <Typography fontWeight={600}>{PHASE_LABELS[phase]}</Typography>
                <Chip label={phaseEntries.length} size="small" variant="outlined" />
                {hasInProgress && isRunning && (
                  <Chip label="In progress" size="small" color="primary" variant="outlined" />
                )}
                {hasError && <Chip label="Error" size="small" color="error" variant="outlined" />}
                {!hasError && !hasInProgress && allSuccess && phaseEntries.length > 0 && (
                  <Chip label="Done" size="small" color="success" variant="outlined" />
                )}
              </Box>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0 }}>
              <Box component="ul" sx={{ m: 0, pl: 0, listStyle: "none" }}>
                {phaseEntries.map((entry) => (
                  <Box
                    component="li"
                    key={entry.id}
                    sx={{
                      display: "flex",
                      gap: 1.25,
                      py: 1.25,
                      borderTop: "1px solid",
                      borderColor: "divider",
                      "&:first-of-type": { borderTop: "none", pt: 0 },
                    }}
                  >
                    <Box sx={{ pt: 0.25 }}>
                      <StatusIcon status={entry.status} />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {entry.action}
                        </Typography>
                        {entry.timestamp && (
                          <Typography variant="caption" color="text.secondary">
                            {formatTime(entry.timestamp)}
                          </Typography>
                        )}
                        <Chip
                          label={entry.status.replace("_", " ")}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: "0.65rem",
                            textTransform: "capitalize",
                          }}
                        />
                      </Box>
                      {entry.detail && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          {entry.detail}
                        </Typography>
                      )}
                      {entry.resource && (
                        <Box
                          sx={{
                            mt: 0.75,
                            px: 1,
                            py: 0.5,
                            borderRadius: 1,
                            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.06),
                            fontFamily: "ui-monospace, monospace",
                            fontSize: "0.75rem",
                          }}
                        >
                          {entry.resource.type}: {entry.resource.name}
                          {entry.resource.id ? ` (${entry.resource.id})` : ""}
                        </Box>
                      )}
                    </Box>
                  </Box>
                ))}
              </Box>
            </AccordionDetails>
          </Accordion>
        );
      })}
    </Box>
  );
}
