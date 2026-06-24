const API_BASE = import.meta.env.VITE_API_URL ?? "";

import type { ImplementationLogEntry } from "@fabric-workbench/medallion-template";

export type { ImplementationLogEntry };

export type RunPhase = "planning" | "reviewing" | "complete" | "error";

export type ImplementationStatus = {
  status: "idle" | "running" | "complete" | "error" | "cancelled" | "cleaning";
  log: string;
  entries?: ImplementationLogEntry[];
  createdResources?: Array<{
    type: string;
    name: string;
    id?: string;
    workspaceId?: string;
  }>;
  error?: string;
  startedAt?: string;
  completedAt?: string;
  implementationRunId?: string;
  cleanupRunId?: string;
};

export type RunStatus = {
  id: string;
  phase: RunPhase;
  plan: string;
  review: string;
  error?: string;
  config: unknown;
  runtime: "local" | "cloud";
  model?: string;
  cloud?: { repoUrl: string; branch?: string };
  createdAt: string;
  updatedAt: string;
  approval?: {
    selectedRecommendationIds: string[];
    proceededAt?: string;
  };
  implementation?: ImplementationStatus;
};

export type StreamEvent =
  | { type: "phase"; phase: RunPhase }
  | { type: "plan-chunk"; text: string }
  | { type: "review-chunk"; text: string }
  | { type: "complete"; status: RunStatus }
  | { type: "error"; message: string; retryable?: boolean };

export type ImplementationStreamEvent =
  | { type: "implementation-status"; status: ImplementationStatus["status"] }
  | { type: "implementation-chunk"; text: string }
  | { type: "implementation-entry"; entry: ImplementationLogEntry }
  | { type: "implementation-complete"; status: RunStatus }
  | { type: "implementation-error"; message: string; retryable?: boolean };

export async function fetchModels(): Promise<string[]> {
  const res = await fetch(`${API_BASE}/api/models`);
  if (!res.ok) throw new Error("Failed to fetch models");
  const data = (await res.json()) as { models: string[] };
  return data.models;
}

export async function startMedallionRun(body: unknown): Promise<{ id: string }> {
  const res = await fetch(`${API_BASE}/api/runs/medallion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(JSON.stringify(err));
  }
  return res.json() as Promise<{ id: string }>;
}

export async function fetchRun(id: string): Promise<RunStatus> {
  const res = await fetch(`${API_BASE}/api/runs/${id}`);
  if (!res.ok) throw new Error("Run not found");
  return res.json() as Promise<RunStatus>;
}

export async function retryRun(id: string): Promise<{ id: string }> {
  const res = await fetch(`${API_BASE}/api/runs/${id}/retry`, { method: "POST" });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      typeof err === "object" && err && "error" in err
        ? String((err as { error: unknown }).error)
        : "Failed to retry run",
    );
  }
  return res.json() as Promise<{ id: string }>;
}

export async function proceedRun(
  id: string,
  selectedRecommendationIds: string[],
): Promise<RunStatus> {
  const res = await fetch(`${API_BASE}/api/runs/${id}/proceed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ selectedRecommendationIds }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      typeof err === "object" && err && "error" in err
        ? String((err as { error: unknown }).error)
        : "Failed to proceed",
    );
  }
  return res.json() as Promise<RunStatus>;
}

export async function startImplementation(id: string): Promise<{ id: string }> {
  const res = await fetch(`${API_BASE}/api/runs/${id}/implement`, { method: "POST" });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      typeof err === "object" && err && "error" in err
        ? String((err as { error: unknown }).error)
        : "Failed to start implementation",
    );
  }
  return res.json() as Promise<{ id: string }>;
}

export async function cancelImplementation(
  id: string,
  cleanup: boolean,
): Promise<RunStatus> {
  const res = await fetch(`${API_BASE}/api/runs/${id}/implement/cancel`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cleanup }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      typeof err === "object" && err && "error" in err
        ? String((err as { error: unknown }).error)
        : "Failed to cancel implementation",
    );
  }
  return res.json() as Promise<RunStatus>;
}

export function subscribeImplementationStream(
  id: string,
  onEvent: (event: ImplementationStreamEvent) => void,
): () => void {
  const source = new EventSource(`${API_BASE}/api/runs/${id}/implement/stream`);

  source.onmessage = (msg) => {
    try {
      onEvent(JSON.parse(msg.data) as ImplementationStreamEvent);
    } catch {
      // ignore malformed events
    }
  };

  source.onerror = () => {
    source.close();
  };

  return () => source.close();
}

export function subscribeRunStream(
  id: string,
  onEvent: (event: StreamEvent) => void,
): () => void {
  const source = new EventSource(`${API_BASE}/api/runs/${id}/stream`);

  source.onmessage = (msg) => {
    try {
      onEvent(JSON.parse(msg.data) as StreamEvent);
    } catch {
      // ignore malformed events
    }
  };

  source.onerror = () => {
    source.close();
  };

  return () => source.close();
}
