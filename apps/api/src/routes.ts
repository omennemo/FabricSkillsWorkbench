import express from "express";
import { v4 as uuidv4 } from "uuid";
import { medallionRunRequestSchema } from "@fabric-workbench/medallion-template";
import { cancelMedallionImplementation, executeMedallionImplementation, executeMedallionRun, listAvailableModels } from "./agentOrchestrator.js";
import { subscribe } from "./eventBus.js";
import { listRuns, loadRun, saveRun } from "./runStore.js";
import type { RunStatus } from "./types.js";

export const router = express.Router();

router.get("/models", async (_req, res) => {
  const models = await listAvailableModels();
  res.json({ models });
});

router.get("/runs", async (_req, res) => {
  const runs = await listRuns();
  res.json({ runs });
});

router.get("/runs/:id", async (req, res) => {
  const run = await loadRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: "Run not found" });
    return;
  }
  res.json(run);
});

router.post("/runs/medallion", async (req, res) => {
  const parsed = medallionRunRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const id = uuidv4();
  const now = new Date().toISOString();
  const run: RunStatus = {
    id,
    phase: "planning",
    plan: "",
    review: "",
    config: parsed.data.config,
    runtime: parsed.data.runtime,
    model: parsed.data.model,
    cloud: parsed.data.cloud,
    createdAt: now,
    updatedAt: now,
  };

  await saveRun(run);
  res.status(202).json({ id });

  void executeMedallionRun(id, parsed.data);
});

router.post("/runs/:id/retry", async (req, res) => {
  const run = await loadRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: "Run not found" });
    return;
  }

  if (run.phase === "planning" || run.phase === "reviewing") {
    res.status(409).json({ error: "Run is already in progress" });
    return;
  }

  const parsed = medallionRunRequestSchema.safeParse({
    config: run.config,
    runtime: run.runtime,
    model: run.model,
    cloud: run.cloud,
  });
  if (!parsed.success) {
    res.status(400).json({ error: "Run cannot be retried: invalid stored configuration" });
    return;
  }

  const now = new Date().toISOString();
  const resetRun: RunStatus = {
    ...run,
    phase: "planning",
    plan: "",
    review: "",
    error: undefined,
    agentId: undefined,
    planRunId: undefined,
    reviewRunId: undefined,
    approval: undefined,
    updatedAt: now,
  };

  await saveRun(resetRun);
  res.status(202).json({ id: run.id });

  void executeMedallionRun(run.id, parsed.data);
});

router.post("/runs/:id/proceed", async (req, res) => {
  const run = await loadRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: "Run not found" });
    return;
  }

  if (run.phase !== "complete") {
    res.status(409).json({ error: "Run must be complete before proceeding to setup" });
    return;
  }

  const { selectedRecommendationIds } = req.body as {
    selectedRecommendationIds?: unknown;
  };

  if (!Array.isArray(selectedRecommendationIds)) {
    res.status(400).json({ error: "selectedRecommendationIds must be an array" });
    return;
  }

  const now = new Date().toISOString();
  const updated: RunStatus = {
    ...run,
    approval: {
      selectedRecommendationIds: selectedRecommendationIds.filter(
        (id): id is string => typeof id === "string",
      ),
      proceededAt: now,
    },
    updatedAt: now,
  };

  await saveRun(updated);
  res.json(updated);
});

router.post("/runs/:id/implement", async (req, res) => {
  const run = await loadRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: "Run not found" });
    return;
  }

  if (run.phase !== "complete") {
    res.status(409).json({ error: "Plan must be complete before implementation" });
    return;
  }

  if (run.implementation?.status === "running") {
    res.status(409).json({ error: "Implementation is already in progress" });
    return;
  }

  res.status(202).json({ id: run.id });

  void executeMedallionImplementation(run.id);
});

router.post("/runs/:id/implement/cancel", async (req, res) => {
  const run = await loadRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: "Run not found" });
    return;
  }

  const cleanup = Boolean((req.body as { cleanup?: boolean })?.cleanup);

  try {
    const updated = await cancelMedallionImplementation(run.id, cleanup);
    res.json(updated);
  } catch (err) {
    res.status(409).json({
      error: err instanceof Error ? err.message : "Failed to cancel implementation",
    });
  }
});

router.get("/runs/:id/implement/stream", async (req, res) => {
  const run = await loadRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: "Run not found" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const send = (data: unknown) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  const impl = run.implementation;
  if (impl) {
    send({ type: "implementation-status", status: impl.status });
    if (impl.entries?.length) {
      for (const entry of impl.entries) {
        send({ type: "implementation-entry", entry });
      }
    }
    if (impl.status === "complete") {
      send({ type: "implementation-complete", status: run });
      res.end();
      return;
    }
    if (impl.status === "error" || impl.status === "cancelled") {
      send({
        type: "implementation-error",
        message: impl.error ?? "Implementation failed",
        retryable: true,
      });
      res.end();
      return;
    }
  }

  if (!impl || (impl.status !== "running" && impl.status !== "cleaning")) {
    res.end();
    return;
  }

  const unsubscribe = subscribe(run.id, (event) => {
    if (
      event.type !== "implementation-chunk" &&
      event.type !== "implementation-status" &&
      event.type !== "implementation-entry" &&
      event.type !== "implementation-complete" &&
      event.type !== "implementation-error"
    ) {
      return;
    }
    send(event);
    if (event.type === "implementation-complete" || event.type === "implementation-error") {
      unsubscribe();
      res.end();
    }
  });

  req.on("close", () => {
    unsubscribe();
  });
});

router.get("/runs/:id/stream", async (req, res) => {
  const run = await loadRun(req.params.id);
  if (!run) {
    res.status(404).json({ error: "Run not found" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const send = (data: unknown) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  send({ type: "phase", phase: run.phase });
  if (run.phase === "complete") {
    send({ type: "complete", status: run });
    res.end();
    return;
  }
  if (run.phase === "error") {
    send({ type: "error", message: run.error ?? "Unknown error" });
    res.end();
    return;
  }

  const unsubscribe = subscribe(run.id, (event) => {
    send(event);
    if (event.type === "complete" || event.type === "error") {
      unsubscribe();
      res.end();
    }
  });

  req.on("close", () => {
    unsubscribe();
  });
});
