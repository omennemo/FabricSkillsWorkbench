import {
  medallionProjectConfigSchema,
  type MedallionProjectConfig,
} from "@fabric-workbench/medallion-template";

export type MedallionTemplateExport = {
  template: "fabric-medallion-architecture";
  templateVersion: "1.0";
  exportedAt: string;
  config: MedallionProjectConfig;
  runSettings?: {
    runtime: "local" | "cloud";
    model?: string;
    cloud?: { repoUrl: string; branch?: string };
  };
  runId?: string;
  approval?: {
    selectedRecommendationIds: string[];
    proceededAt?: string;
  };
};

export function buildMedallionTemplateExport(
  config: MedallionProjectConfig,
  extras?: Omit<MedallionTemplateExport, "template" | "templateVersion" | "exportedAt" | "config">,
): MedallionTemplateExport {
  return {
    template: "fabric-medallion-architecture",
    templateVersion: "1.0",
    exportedAt: new Date().toISOString(),
    config,
    ...extras,
  };
}

export function downloadMedallionTemplate(
  config: MedallionProjectConfig,
  extras?: Omit<MedallionTemplateExport, "template" | "templateVersion" | "exportedAt" | "config">,
): void {
  const payload = buildMedallionTemplateExport(config, extras);
  const safeName = config.projectName.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "medallion";
  const filename = `${safeName}-medallion-template.json`;

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export type ParseTemplateResult =
  | { ok: true; data: MedallionTemplateExport }
  | { ok: false; error: string };

function formatZodError(error: { issues: { path: (string | number)[]; message: string }[] }): string {
  const first = error.issues[0];
  if (!first) return "Invalid template configuration";
  const path = first.path.length > 0 ? `${first.path.join(".")}: ` : "";
  return `${path}${first.message}`;
}

export async function parseMedallionTemplateFile(file: File): Promise<ParseTemplateResult> {
  if (!file.name.endsWith(".json") && file.type !== "application/json") {
    return { ok: false, error: "Please upload a JSON template file" };
  }

  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    return { ok: false, error: "Could not parse JSON file" };
  }

  if (!json || typeof json !== "object") {
    return { ok: false, error: "Template file must contain a JSON object" };
  }

  const record = json as Record<string, unknown>;
  const configSource = "config" in record ? record.config : record;
  const parsedConfig = medallionProjectConfigSchema.safeParse(configSource);

  if (!parsedConfig.success) {
    return { ok: false, error: formatZodError(parsedConfig.error) };
  }

  const runSettings = record.runSettings;
  const normalizedRunSettings =
    runSettings &&
    typeof runSettings === "object" &&
    "runtime" in runSettings &&
    (runSettings.runtime === "local" || runSettings.runtime === "cloud")
      ? {
          runtime: runSettings.runtime as "local" | "cloud",
          model: typeof (runSettings as { model?: unknown }).model === "string"
            ? (runSettings as { model: string }).model
            : undefined,
          cloud:
            typeof (runSettings as { cloud?: unknown }).cloud === "object" &&
            (runSettings as { cloud?: { repoUrl?: unknown } }).cloud?.repoUrl &&
            typeof (runSettings as { cloud: { repoUrl: unknown } }).cloud.repoUrl === "string"
              ? {
                  repoUrl: (runSettings as { cloud: { repoUrl: string } }).cloud.repoUrl,
                  branch:
                    typeof (runSettings as { cloud: { branch?: unknown } }).cloud.branch === "string"
                      ? (runSettings as { cloud: { branch: string } }).cloud.branch
                      : undefined,
                }
              : undefined,
        }
      : undefined;

  return {
    ok: true,
    data: {
      template: "fabric-medallion-architecture",
      templateVersion:
        typeof record.templateVersion === "string" ? record.templateVersion : "1.0",
      exportedAt:
        typeof record.exportedAt === "string" ? record.exportedAt : new Date().toISOString(),
      config: parsedConfig.data,
      runSettings: normalizedRunSettings,
      runId: typeof record.runId === "string" ? record.runId : undefined,
    },
  };
}
