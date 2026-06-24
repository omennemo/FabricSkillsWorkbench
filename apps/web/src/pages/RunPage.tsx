import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Box, CircularProgress, Typography } from "@mui/material";
import { parseReviewMarkdown } from "@fabric-workbench/medallion-template";
import {
  fetchRun,
  proceedRun,
  retryRun,
  subscribeRunStream,
  type RunPhase,
  type RunStatus,
  type StreamEvent,
} from "../api/client";
import { RunView } from "../components/RunView";

function applyStreamEvent(
  event: StreamEvent,
  setters: {
    setPhase: (phase: RunPhase) => void;
    setPlan: React.Dispatch<React.SetStateAction<string>>;
    setReview: React.Dispatch<React.SetStateAction<string>>;
    setRun: React.Dispatch<React.SetStateAction<RunStatus | null>>;
    setError: React.Dispatch<React.SetStateAction<string | undefined>>;
  },
) {
  if (event.type === "phase") setters.setPhase(event.phase);
  if (event.type === "plan-chunk") setters.setPlan((p) => p + event.text);
  if (event.type === "review-chunk") setters.setReview((r) => r + event.text);
  if (event.type === "complete") {
    setters.setRun(event.status);
    setters.setPlan(event.status.plan);
    setters.setReview(event.status.review);
    setters.setPhase("complete");
    setters.setError(undefined);
  }
  if (event.type === "error") {
    setters.setError(event.message);
    setters.setPhase("error");
  }
}

function defaultSelectedIds(review: string, run: RunStatus | null): string[] {
  if (run?.approval?.selectedRecommendationIds?.length) {
    return run.approval.selectedRecommendationIds;
  }
  if (!review) return [];
  return parseReviewMarkdown(review).recommendations.map((r) => r.id);
}

export function RunPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [run, setRun] = useState<RunStatus | null>(null);
  const [plan, setPlan] = useState("");
  const [review, setReview] = useState("");
  const [phase, setPhase] = useState<RunPhase>("planning");
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [proceeding, setProceeding] = useState(false);
  const [selectedRecommendationIds, setSelectedRecommendationIds] = useState<string[]>([]);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const selectionInitializedRef = useRef(false);

  const streamSetters = { setPhase, setPlan, setReview, setRun, setError };

  const attachStream = useCallback(
    (runId: string) => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = subscribeRunStream(runId, (event) =>
        applyStreamEvent(event, streamSetters),
      );
    },
    [setPhase, setPlan, setReview, setRun, setError],
  );

  useEffect(() => {
    if (!id) return;

    let cancelled = false;

    async function load(runId: string) {
      try {
        const initial = await fetchRun(runId);
        if (cancelled) return;
        setRun(initial);
        setPlan(initial.plan);
        setReview(initial.review);
        setPhase(initial.phase);
        setError(initial.error);
        setSelectedRecommendationIds(defaultSelectedIds(initial.review, initial));
        selectionInitializedRef.current = Boolean(initial.review);
        setLoading(false);

        if (initial.phase === "complete" || initial.phase === "error") return;

        attachStream(runId);
      } catch {
        if (!cancelled) {
          setError("Failed to load run");
          setPhase("error");
          setLoading(false);
        }
      }
    }

    void load(id);
    return () => {
      cancelled = true;
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
  }, [id, attachStream]);

  useEffect(() => {
    if (!review || selectionInitializedRef.current) return;
    const parsed = parseReviewMarkdown(review);
    if (parsed.recommendations.length > 0) {
      setSelectedRecommendationIds(parsed.recommendations.map((r) => r.id));
      selectionInitializedRef.current = true;
    }
  }, [review]);

  const handleRetry = async () => {
    if (!id || retrying) return;

    setRetrying(true);
    setError(undefined);
    setPlan("");
    setReview("");
    setPhase("planning");
    setSelectedRecommendationIds([]);
    selectionInitializedRef.current = false;

    attachStream(id);

    try {
      await retryRun(id);
      const updated = await fetchRun(id);
      setRun(updated);
    } catch (err) {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      setError(err instanceof Error ? err.message : "Failed to retry run");
      setPhase("error");
    } finally {
      setRetrying(false);
    }
  };

  const handleProceed = async () => {
    if (!id || proceeding || phase !== "complete") return;

    setProceeding(true);
    try {
      await proceedRun(id, selectedRecommendationIds);
      navigate(`/runs/${id}/setup`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to proceed to setup");
    } finally {
      setProceeding(false);
    }
  };

  if (!id) {
    return <Typography>Invalid run ID</Typography>;
  }

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <RunView
      runId={id}
      run={run}
      phase={phase}
      plan={plan}
      review={review}
      error={error ?? run?.error}
      onRetry={handleRetry}
      retrying={retrying}
      onProceed={handleProceed}
      proceeding={proceeding}
      selectedRecommendationIds={selectedRecommendationIds}
      onRecommendationSelectionChange={setSelectedRecommendationIds}
    />
  );
}
