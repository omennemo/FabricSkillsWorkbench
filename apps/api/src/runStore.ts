import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { RunStatus } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RUNS_DIR = path.resolve(__dirname, "../data/runs");

export async function ensureRunsDir(): Promise<void> {
  await mkdir(RUNS_DIR, { recursive: true });
}

function runPath(id: string): string {
  return path.join(RUNS_DIR, `${id}.json`);
}

export async function saveRun(run: RunStatus): Promise<void> {
  await ensureRunsDir();
  await writeFile(runPath(run.id), JSON.stringify(run, null, 2), "utf-8");
}

export async function loadRun(id: string): Promise<RunStatus | null> {
  try {
    const raw = await readFile(runPath(id), "utf-8");
    return JSON.parse(raw) as RunStatus;
  } catch {
    return null;
  }
}

export async function listRuns(): Promise<RunStatus[]> {
  await ensureRunsDir();
  const { readdir } = await import("node:fs/promises");
  const files = await readdir(RUNS_DIR);
  const runs: RunStatus[] = [];
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const run = await loadRun(file.replace(/\.json$/, ""));
    if (run) runs.push(run);
  }
  return runs.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}
