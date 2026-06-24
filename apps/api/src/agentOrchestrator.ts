import path from "node:path";
import { fileURLToPath } from "node:url";
import { Agent, Cursor, CursorAgentError, type SDKMessage } from "@cursor/sdk";
import {
  SENIOR_STAFF_ENGINEER_SYSTEM_PROMPT,
  buildMedallionCleanupPrompt,
  buildMedallionImplementationPrompt,
  buildMedallionPlanPrompt,
  buildReviewDelegationPrompt,
  collectResources,
  parseImplementationLog,
  parseLogLine,
  parseReviewMarkdown,
  type MedallionRunRequest,
} from "@fabric-workbench/medallion-template";
import { emit } from "./eventBus.js";
import {
  clearImplementationSession,
  getImplementationSession,
  isImplementationCancelRequested,
  registerImplementationSession,
  requestImplementationCancel,
} from "./implementationRegistry.js";
import { saveRun } from "./runStore.js";
import type { ImplementationLogEntry, RunStatus } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(__dirname, "../../..");

type StreamChannel = "plan" | "review" | "implementation";

const STREAM_EVENT_TYPE: Record<StreamChannel, StreamEventType> = {
  plan: "plan-chunk",
  review: "review-chunk",
  implementation: "implementation-chunk",
};

type StreamEventType = "plan-chunk" | "review-chunk" | "implementation-chunk";

function extractTextFromStream(event: SDKMessage): string {
  if (event.type !== "assistant") return "";
  const content = event.message?.content;
  if (!content) return "";
  return content
    .filter((block) => block.type === "text" && "text" in block && block.text)
    .map((block) => ("text" in block ? block.text : "") ?? "")
    .join("");
}

async function streamRun(
  runId: string,
  run: Awaited<ReturnType<Awaited<ReturnType<typeof Agent.create>>["send"]>>,
  channel: StreamChannel,
  onChunk: (text: string) => void,
): Promise<string> {
  let accumulated = "";
  for await (const event of run.stream()) {
    const text = extractTextFromStream(event);
    if (!text) continue;
    accumulated += text;
    onChunk(text);
    emit(runId, { type: STREAM_EVENT_TYPE[channel], text });
  }
  return accumulated;
}

async function streamImplementationRun(
  runId: string,
  agentRun: Awaited<ReturnType<Awaited<ReturnType<typeof Agent.create>>["send"]>>,
  onUpdate: (state: { log: string; entries: ImplementationLogEntry[] }) => void,
  existingEntries: ImplementationLogEntry[] = [],
): Promise<{ log: string; entries: ImplementationLogEntry[]; cancelled: boolean }> {
  let accumulated = "";
  let lineBuffer = "";
  let entryIndex = existingEntries.length;
  const entries = [...existingEntries];

  const flushLine = (line: string) => {
    const parsed = parseLogLine(line);
    if (!parsed) return;
    const entry: ImplementationLogEntry = {
      ...parsed,
      id: `entry-${entryIndex++}`,
    };
    entries.push(entry);
    emit(runId, { type: "implementation-entry", entry });
  };

  for await (const event of agentRun.stream()) {
    if (isImplementationCancelRequested(runId)) {
      break;
    }

    const text = extractTextFromStream(event);
    if (!text) continue;

    accumulated += text;
    lineBuffer += text;

    const lines = lineBuffer.split("\n");
    lineBuffer = lines.pop() ?? "";

    for (const line of lines) {
      flushLine(line);
    }

    onUpdate({ log: accumulated, entries: [...entries] });
    emit(runId, { type: "implementation-chunk", text });
  }

  if (lineBuffer.trim()) {
    flushLine(lineBuffer);
    onUpdate({ log: accumulated, entries: [...entries] });
  }

  return {
    log: accumulated,
    entries,
    cancelled: isImplementationCancelRequested(runId),
  };
}

function buildAgentOptions(request: MedallionRunRequest, mode: "plan" | "agent") {
  const apiKey = process.env.CURSOR_API_KEY!;
  const modelId = request.model ?? "composer-2.5";
  const isLocal = request.runtime === "local";

  return {
    apiKey,
    model: { id: modelId },
    mode,
    ...(isLocal
      ? {
          local: {
            cwd: WORKSPACE_ROOT,
            settingSources: ["user", "project", "plugins"] as const,
          },
        }
      : {
          cloud: {
            repos: [
              {
                url: request.cloud!.repoUrl,
                startingRef: request.cloud!.branch ?? "main",
              },
            ],
          },
        }),
    agents: {
      "senior-staff-engineer": {
        description:
          "Senior Staff Engineer architecture reviewer for Fabric medallion plans.",
        prompt: SENIOR_STAFF_ENGINEER_SYSTEM_PROMPT,
        model: "inherit" as const,
      },
    },
  };
}

function toRunRequest(run: RunStatus): MedallionRunRequest {
  return {
    config: run.config as MedallionRunRequest["config"],
    runtime: run.runtime,
    model: run.model,
    cloud: run.cloud,
  };
}

function getIncludedRecommendations(run: RunStatus) {
  const parsed = parseReviewMarkdown(run.review);
  const ids =
    run.approval?.selectedRecommendationIds ??
    parsed.recommendations.map((recommendation) => recommendation.id);
  return parsed.recommendations
    .filter((recommendation) => ids.includes(recommendation.id))
    .map((recommendation) => ({
      id: recommendation.id,
      title: recommendation.title,
      detail: recommendation.detail,
      priority: recommendation.priority,
    }));
}

export async function executeMedallionRun(
  runId: string,
  request: MedallionRunRequest,
): Promise<void> {
  const apiKey = process.env.CURSOR_API_KEY;
  if (!apiKey) {
    const message = "CURSOR_API_KEY is not configured on the server";
    await updateRunError(runId, message);
    emit(runId, { type: "error", message, retryable: false });
    return;
  }

  const isLocal = request.runtime === "local";

  if (!isLocal && !request.cloud?.repoUrl) {
    const message = "Cloud runtime requires repoUrl in cloud config";
    await updateRunError(runId, message);
    emit(runId, { type: "error", message, retryable: false });
    return;
  }

  let run = await loadRunOrThrow(runId);

  try {
    const agent = await Agent.create(buildAgentOptions(request, "plan"));

    try {
      run.agentId = agent.agentId;
      run.phase = "planning";
      run.updatedAt = new Date().toISOString();
      await saveRun(run);
      emit(runId, { type: "phase", phase: "planning" });

      const planRun = await agent.send(buildMedallionPlanPrompt(request.config));
      run.planRunId = planRun.id;

      const planText = await streamRun(runId, planRun, "plan", (chunk) => {
        run.plan += chunk;
      });

      const planResult = await planRun.wait();
      if (planResult.status === "error") {
        throw new RunExecutionError("Plan generation failed", false);
      }

      run.plan = planText || run.plan;
      run.phase = "reviewing";
      run.updatedAt = new Date().toISOString();
      await saveRun(run);
      emit(runId, { type: "phase", phase: "reviewing" });

      const reviewRun = await agent.send(buildReviewDelegationPrompt());
      run.reviewRunId = reviewRun.id;

      const reviewText = await streamRun(runId, reviewRun, "review", (chunk) => {
        run.review += chunk;
      });

      const reviewResult = await reviewRun.wait();
      if (reviewResult.status === "error") {
        throw new RunExecutionError("Review generation failed", false);
      }

      run.review = reviewText || run.review;
      run.phase = "complete";
      run.updatedAt = new Date().toISOString();
      await saveRun(run);
      emit(runId, { type: "phase", phase: "complete" });
      emit(runId, { type: "complete", status: run });
    } finally {
      await agent[Symbol.asyncDispose]();
    }
  } catch (err) {
    await handleRunError(runId, err);
  }
}

export async function executeMedallionImplementation(runId: string): Promise<void> {
  const apiKey = process.env.CURSOR_API_KEY;
  if (!apiKey) {
    const message = "CURSOR_API_KEY is not configured on the server";
    await updateImplementationError(runId, message);
    emit(runId, { type: "implementation-error", message, retryable: false });
    return;
  }

  let run = await loadRunOrThrow(runId);

  if (run.phase !== "complete") {
    const message = "Plan must be complete before Fabric implementation";
    await updateImplementationError(runId, message);
    emit(runId, { type: "implementation-error", message, retryable: false });
    return;
  }

  if (run.implementation?.status === "running" || run.implementation?.status === "cleaning") {
    return;
  }

  if (!run.plan.trim()) {
    const message = "Implementation plan is empty";
    await updateImplementationError(runId, message);
    emit(runId, { type: "implementation-error", message, retryable: false });
    return;
  }

  const request = toRunRequest(run);
  const isLocal = request.runtime === "local";

  if (!isLocal && !request.cloud?.repoUrl) {
    const message = "Cloud runtime requires repoUrl in cloud config";
    await updateImplementationError(runId, message);
    emit(runId, { type: "implementation-error", message, retryable: false });
    return;
  }

  const startedAt = new Date().toISOString();
  run.implementation = {
    status: "running",
    log: "",
    entries: [],
    createdResources: [],
    startedAt,
  };
  run.updatedAt = startedAt;
  await saveRun(run);
  emit(runId, { type: "implementation-status", status: "running" });

  let agent: Awaited<ReturnType<typeof Agent.create>> | undefined;

  try {
    agent = await Agent.create(buildAgentOptions(request, "agent"));
    const implementationRun = await agent.send(
      buildMedallionImplementationPrompt({
        config: request.config,
        plan: run.plan,
        includedRecommendations: getIncludedRecommendations(run),
      }),
    );

    if (!run.implementation) throw new Error("Implementation state missing");
    run.implementation.implementationRunId = implementationRun.id;
    await saveRun(run);

    registerImplementationSession(runId, {
      runId,
      implementationRun,
      cancelRequested: false,
      disposeAgent: async () => {
        await agent?.[Symbol.asyncDispose]();
      },
    });

    const streamed = await streamImplementationRun(
      runId,
      implementationRun,
      (state) => {
        if (!run.implementation) return;
        run.implementation.log = state.log;
        run.implementation.entries = state.entries;
        run.implementation.createdResources = collectResources(state.entries);
      },
      run.implementation.entries,
    );

    clearImplementationSession(runId);

    if (streamed.cancelled) {
      return;
    }

    const result = await implementationRun.wait();
    if (result.status === "error") {
      throw new RunExecutionError("Fabric implementation failed", true);
    }

    const entries =
      streamed.entries.length > 0
        ? streamed.entries
        : parseImplementationLog(streamed.log).map((entry, index) => ({
            ...entry,
            id: entry.id || `entry-${index}`,
          }));

    run.implementation = {
      status: "complete",
      log: streamed.log,
      entries,
      createdResources: collectResources(entries),
      startedAt,
      completedAt: new Date().toISOString(),
      implementationRunId: implementationRun.id,
    };
    run.updatedAt = new Date().toISOString();
    await saveRun(run);
    emit(runId, { type: "implementation-status", status: "complete" });
    emit(runId, { type: "implementation-complete", status: run });
  } catch (err) {
    clearImplementationSession(runId);
    if (isImplementationCancelRequested(runId)) {
      return;
    }

    const isAgentError = err instanceof CursorAgentError;
    const message = isAgentError
      ? `Implementation failed: ${err.message}`
      : err instanceof RunExecutionError
        ? err.message
        : err instanceof Error
          ? err.message
          : "Unknown implementation error";

    const retryable = isAgentError ? err.isRetryable : err instanceof RunExecutionError ? err.retryable : false;
    const partialLog = run.implementation?.log ?? "";
    const entries = run.implementation?.entries ?? parseImplementationLog(partialLog);
    run.implementation = {
      status: "error",
      log: partialLog,
      entries,
      createdResources: collectResources(entries),
      error: message,
      startedAt,
      completedAt: new Date().toISOString(),
      implementationRunId: run.implementation?.implementationRunId,
    };
    run.updatedAt = new Date().toISOString();
    await saveRun(run);
    emit(runId, { type: "implementation-status", status: "error" });
    emit(runId, { type: "implementation-error", message, retryable });
  } finally {
    clearImplementationSession(runId);
    await agent?.[Symbol.asyncDispose]();
  }
}

export async function cancelMedallionImplementation(
  runId: string,
  cleanup: boolean,
): Promise<RunStatus> {
  const run = await loadRunOrThrow(runId);

  if (run.implementation?.status !== "running" && run.implementation?.status !== "cleaning") {
    throw new Error("No implementation is currently running");
  }

  requestImplementationCancel(runId);
  const session = getImplementationSession(runId);

  if (session) {
    try {
      await session.implementationRun.cancel();
    } catch {
      // run may already be finished
    }
    try {
      await session.disposeAgent();
    } catch {
      // ignore dispose errors
    }
    clearImplementationSession(runId);
  }

  const partialLog = run.implementation?.log ?? "";
  const entries = run.implementation?.entries?.length
    ? run.implementation.entries
    : parseImplementationLog(partialLog);
  const createdResources = collectResources(entries);
  const now = new Date().toISOString();

  run.implementation = {
    ...run.implementation,
    status: cleanup && createdResources.length > 0 ? "cleaning" : "cancelled",
    log: partialLog,
    entries,
    createdResources,
    error: cleanup ? undefined : "Deployment stopped by user",
    completedAt: now,
  };
  run.updatedAt = now;
  await saveRun(run);
  emit(runId, { type: "implementation-status", status: run.implementation.status });

  if (cleanup && createdResources.length > 0) {
    void executeMedallionCleanup(runId);
  } else {
    emit(runId, { type: "implementation-error", message: "Deployment stopped by user", retryable: true });
  }

  return run;
}

async function executeMedallionCleanup(runId: string): Promise<void> {
  let run = await loadRunOrThrow(runId);
  const request = toRunRequest(run);
  const apiKey = process.env.CURSOR_API_KEY;
  if (!apiKey) return;

  const createdResources = run.implementation?.createdResources ?? [];
  const startedAt = run.implementation?.startedAt ?? new Date().toISOString();
  const existingEntries = run.implementation?.entries ?? [];
  const existingLog = run.implementation?.log ?? "";

  emit(runId, { type: "implementation-status", status: "cleaning" });

  let agent: Awaited<ReturnType<typeof Agent.create>> | undefined;

  try {
    agent = await Agent.create(buildAgentOptions(request, "agent"));
    const cleanupRun = await agent.send(
      buildMedallionCleanupPrompt({
        config: request.config,
        createdResources,
        partialLog: existingLog,
      }),
    );

    if (!run.implementation) return;
    run.implementation.cleanupRunId = cleanupRun.id;
    run.implementation.status = "cleaning";
    await saveRun(run);

    registerImplementationSession(runId, {
      runId,
      implementationRun: cleanupRun,
      cancelRequested: false,
      disposeAgent: async () => {
        await agent?.[Symbol.asyncDispose]();
      },
    });

    const streamed = await streamImplementationRun(
      runId,
      cleanupRun,
      (state) => {
        if (!run.implementation) return;
        run.implementation.log = `${existingLog}\n\n--- Cleanup ---\n${state.log}`;
        run.implementation.entries = [...existingEntries, ...state.entries];
      },
      existingEntries,
    );

    clearImplementationSession(runId);

    if (!streamed.cancelled) {
      await cleanupRun.wait();
    }

    const allEntries = streamed.entries;
    run.implementation = {
      status: streamed.cancelled ? "cancelled" : "cancelled",
      log: `${existingLog}\n\n--- Cleanup ---\n${streamed.log}`,
      entries: allEntries,
      createdResources: collectResources(allEntries),
      error: streamed.cancelled ? "Cleanup stopped by user" : "Deployment stopped and resources cleaned up",
      startedAt,
      completedAt: new Date().toISOString(),
      implementationRunId: run.implementation?.implementationRunId,
      cleanupRunId: cleanupRun.id,
    };
    run.updatedAt = new Date().toISOString();
    await saveRun(run);
    emit(runId, { type: "implementation-status", status: "cancelled" });
    emit(runId, {
      type: "implementation-error",
      message: run.implementation.error ?? "Deployment cancelled",
      retryable: true,
    });
  } catch (err) {
    clearImplementationSession(runId);
    const message =
      err instanceof Error ? err.message : "Cleanup failed";
    run.implementation = {
      status: "error",
      log: run.implementation?.log ?? existingLog,
      entries: run.implementation?.entries ?? existingEntries,
      createdResources,
      error: `Cleanup failed: ${message}`,
      startedAt,
      completedAt: new Date().toISOString(),
      implementationRunId: run.implementation?.implementationRunId,
      cleanupRunId: run.implementation?.cleanupRunId,
    };
    run.updatedAt = new Date().toISOString();
    await saveRun(run);
    emit(runId, { type: "implementation-status", status: "error" });
    emit(runId, { type: "implementation-error", message, retryable: true });
  } finally {
    await agent?.[Symbol.asyncDispose]();
  }
}

class RunExecutionError extends Error {
  constructor(
    message: string,
    public retryable: boolean,
  ) {
    super(message);
    this.name = "RunExecutionError";
  }
}

async function loadRunOrThrow(runId: string): Promise<RunStatus> {
  const { loadRun } = await import("./runStore.js");
  const run = await loadRun(runId);
  if (!run) throw new Error(`Run ${runId} not found`);
  return run;
}

async function updateRunError(runId: string, message: string): Promise<void> {
  const run = await loadRunOrThrow(runId);
  run.phase = "error";
  run.error = message;
  run.updatedAt = new Date().toISOString();
  await saveRun(run);
}

async function updateImplementationError(runId: string, message: string): Promise<void> {
  const run = await loadRunOrThrow(runId);
  const now = new Date().toISOString();
  run.implementation = {
    status: "error",
    log: run.implementation?.log ?? "",
    error: message,
    startedAt: run.implementation?.startedAt ?? now,
    completedAt: now,
  };
  run.updatedAt = now;
  await saveRun(run);
}

async function handleRunError(runId: string, err: unknown): Promise<void> {
  const isAgentError = err instanceof CursorAgentError;
  const message = isAgentError
    ? `Agent startup failed: ${err.message}`
    : err instanceof RunExecutionError
      ? err.message
      : err instanceof Error
        ? err.message
        : "Unknown error";

  const retryable = isAgentError ? err.isRetryable : false;
  await updateRunError(runId, message);
  emit(runId, { type: "error", message, retryable });
}

export async function listAvailableModels(): Promise<string[]> {
  const apiKey = process.env.CURSOR_API_KEY;
  if (!apiKey) return ["composer-2.5"];

  try {
    const models = await Cursor.models.list({ apiKey });
    return models.map((m) => m.id);
  } catch {
    return ["composer-2.5"];
  }
}
