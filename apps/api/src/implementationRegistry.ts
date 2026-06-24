import type { Run } from "@cursor/sdk";

type ActiveImplementationSession = {
  runId: string;
  implementationRun: Run;
  disposeAgent: () => Promise<void>;
  cancelRequested: boolean;
};

const sessions = new Map<string, ActiveImplementationSession>();

export function registerImplementationSession(
  runId: string,
  session: ActiveImplementationSession,
): void {
  sessions.set(runId, session);
}

export function getImplementationSession(runId: string): ActiveImplementationSession | undefined {
  return sessions.get(runId);
}

export function clearImplementationSession(runId: string): void {
  sessions.delete(runId);
}

export function requestImplementationCancel(runId: string): boolean {
  const session = sessions.get(runId);
  if (!session) return false;
  session.cancelRequested = true;
  return true;
}

export function isImplementationCancelRequested(runId: string): boolean {
  return sessions.get(runId)?.cancelRequested ?? false;
}
