import type { StreamEvent, StreamListener } from "./types.js";

const listeners = new Map<string, Set<StreamListener>>();

export function subscribe(runId: string, listener: StreamListener): () => void {
  if (!listeners.has(runId)) {
    listeners.set(runId, new Set());
  }
  listeners.get(runId)!.add(listener);
  return () => {
    listeners.get(runId)?.delete(listener);
  };
}

export function emit(runId: string, event: StreamEvent): void {
  const set = listeners.get(runId);
  if (!set) return;
  for (const listener of set) {
    listener(event);
  }
}

export function clearListeners(runId: string): void {
  listeners.delete(runId);
}
