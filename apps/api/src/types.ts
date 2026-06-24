export type RunPhase = "planning" | "reviewing" | "complete" | "error";

import type {
  ImplementationLogEntry,
  ImplementationResource,
} from "@fabric-workbench/medallion-template";

export type { ImplementationLogEntry, ImplementationResource };

export type ImplementationStatus = {
  status: "idle" | "running" | "complete" | "error" | "cancelled" | "cleaning";
  log: string;
  entries?: ImplementationLogEntry[];
  createdResources?: ImplementationResource[];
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
  agentId?: string;
  planRunId?: string;
  reviewRunId?: string;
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
  | { type: "error"; message: string; retryable?: boolean }
  | { type: "implementation-status"; status: ImplementationStatus["status"] }
  | { type: "implementation-chunk"; text: string }
  | { type: "implementation-entry"; entry: ImplementationLogEntry }
  | { type: "implementation-complete"; status: RunStatus }
  | { type: "implementation-error"; message: string; retryable?: boolean };

export type StreamListener = (event: StreamEvent) => void;
