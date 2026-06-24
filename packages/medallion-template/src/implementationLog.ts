export type ImplementationPhase =
  | "foundation"
  | "bronze"
  | "silver"
  | "gold"
  | "orchestration"
  | "summary"
  | "cleanup"
  | "other";

export type ImplementationLogStatus =
  | "info"
  | "in_progress"
  | "success"
  | "warning"
  | "error";

export type ImplementationResource = {
  type: string;
  name: string;
  id?: string;
  workspaceId?: string;
};

export type ImplementationLogEntry = {
  id: string;
  timestamp: string;
  phase: ImplementationPhase;
  status: ImplementationLogStatus;
  action: string;
  detail?: string;
  resource?: ImplementationResource;
};

const LOG_PREFIX = "@LOG ";

const PHASES: ImplementationPhase[] = [
  "foundation",
  "bronze",
  "silver",
  "gold",
  "orchestration",
  "summary",
  "cleanup",
  "other",
];

function slugify(text: string, index: number): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return slug ? `${slug}-${index}` : `entry-${index}`;
}

export function parseLogLine(line: string): ImplementationLogEntry | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(LOG_PREFIX)) return null;

  try {
    const payload = JSON.parse(trimmed.slice(LOG_PREFIX.length)) as {
      phase?: string;
      status?: string;
      action?: string;
      detail?: string;
      resource?: ImplementationResource;
      timestamp?: string;
    };

    if (!payload.action) return null;

    const phase = PHASES.includes(payload.phase as ImplementationPhase)
      ? (payload.phase as ImplementationPhase)
      : "other";

    const status = (
      ["info", "in_progress", "success", "warning", "error"] as const
    ).includes(payload.status as ImplementationLogStatus)
      ? (payload.status as ImplementationLogStatus)
      : "info";

    return {
      id: slugify(payload.action, Date.now()),
      timestamp: payload.timestamp ?? new Date().toISOString(),
      phase,
      status,
      action: payload.action,
      detail: payload.detail,
      resource: payload.resource,
    };
  } catch {
    return null;
  }
}

export function parseImplementationLog(log: string): ImplementationLogEntry[] {
  const entries: ImplementationLogEntry[] = [];
  let index = 0;

  for (const line of log.split("\n")) {
    const parsed = parseLogLine(line);
    if (parsed) {
      entries.push({ ...parsed, id: slugify(parsed.action, index++) });
    }
  }

  if (entries.length > 0) return entries;

  return parseLegacyProseLog(log);
}

function inferStatus(sentence: string): ImplementationLogStatus {
  const lower = sentence.toLowerCase();
  if (/\b(failed|error|unable|cannot|couldn't)\b/.test(lower)) return "error";
  if (/\b(warn|likely|issue|switching)\b/.test(lower)) return "warning";
  if (/\b(created|success|good|complete|fixed|verified)\b/.test(lower)) return "success";
  if (/\b(fixing|checking|reading|building|verifying|scanning)\b/.test(lower)) return "in_progress";
  return "info";
}

function inferPhase(sentence: string, current: ImplementationPhase): ImplementationPhase {
  const lower = sentence.toLowerCase();
  if (/\b(cleanup|delete|remove|rollback)\b/.test(lower)) return "cleanup";
  if (/\b(bronze|raw|landing|ingest)\b/.test(lower)) return "bronze";
  if (/\b(silver|dedup|quality)\b/.test(lower)) return "silver";
  if (/\b(gold|aggregat|semantic|power bi)\b/.test(lower)) return "gold";
  if (/\b(pipeline|orchestr|schedule|notebook)\b/.test(lower)) return "orchestration";
  if (/\b(workspace|lakehouse|capacity|auth|foundation)\b/.test(lower)) return "foundation";
  return current;
}

function parseLegacyProseLog(log: string): ImplementationLogEntry[] {
  if (!log.trim()) return [];

  const sections = log.split(/\n(?=##\s+)/);
  const entries: ImplementationLogEntry[] = [];
  let index = 0;
  let phase: ImplementationPhase = "other";

  for (const section of sections) {
    const heading = section.match(/^##\s+(\w+)/i);
    if (heading) {
      const key = heading[1].toLowerCase();
      phase = PHASES.includes(key as ImplementationPhase) ? (key as ImplementationPhase) : "other";
    }

    const body = section.replace(/^##\s+\w+\s*/i, "").trim();
    const sentences = body.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 8);

    for (const sentence of sentences) {
      const trimmed = sentence.trim();
      phase = inferPhase(trimmed, phase);
      entries.push({
        id: slugify(trimmed, index++),
        timestamp: new Date().toISOString(),
        phase,
        status: inferStatus(trimmed),
        action: trimmed.length > 120 ? `${trimmed.slice(0, 117)}…` : trimmed,
        detail: trimmed.length > 120 ? trimmed : undefined,
      });
    }
  }

  if (entries.length > 0) return entries;

  const fallbackSentences = log.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 8);
  return fallbackSentences.map((sentence, i) => {
    const trimmed = sentence.trim();
    return {
      id: slugify(trimmed, i),
      timestamp: new Date().toISOString(),
      phase: inferPhase(trimmed, "other"),
      status: inferStatus(trimmed),
      action: trimmed.length > 120 ? `${trimmed.slice(0, 117)}…` : trimmed,
      detail: trimmed.length > 120 ? trimmed : undefined,
    };
  });
}

export function collectResources(entries: ImplementationLogEntry[]): ImplementationResource[] {
  const seen = new Set<string>();
  const resources: ImplementationResource[] = [];

  for (const entry of entries) {
    if (!entry.resource) continue;
    const key = `${entry.resource.type}:${entry.resource.id ?? entry.resource.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    resources.push(entry.resource);
  }

  return resources;
}

export const IMPLEMENTATION_LOG_FORMAT_HELP = `Output progress ONLY as @LOG JSON lines (one per action, no prose paragraphs).

Format (strict):
@LOG {"phase":"foundation|bronze|silver|gold|orchestration|summary","status":"info|in_progress|success|warning|error","action":"Short title","detail":"Optional detail","resource":{"type":"workspace|lakehouse|notebook|pipeline|table","name":"...","id":"...","workspaceId":"..."},"timestamp":"ISO-8601"}

Rules:
- Emit an @LOG line BEFORE starting each action (status in_progress) and AFTER completion (success/error).
- Include resource id/name whenever Fabric creates or discovers an item.
- Use phase headers only via the phase field — do not write unstructured paragraphs.
- End with phase summary and a final @LOG with phase summary and status success or error.`;
