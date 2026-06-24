import { z } from "zod";

export const environmentSchema = z.enum(["dev", "test", "prod"]);
export const deploymentModeSchema = z.enum(["multi-workspace", "single-workspace"]);
export const runtimeModeSchema = z.enum(["local", "cloud"]);

export const sourceTypeSchema = z.enum([
  "csv",
  "parquet",
  "json",
  "pipeline-copy",
  "onelake-shortcut",
  "other",
]);

export const fileFormatSchema = z.enum(["csv", "parquet", "json", "delta", "other"]);
export const writeModeSchema = z.enum(["append", "overwrite", "merge"]);

export const qualityRuleTypeSchema = z.enum([
  "deduplicate",
  "null-handling",
  "range-validation",
  "constraint",
  "custom",
]);

export const qualityRuleSchema = z.object({
  type: qualityRuleTypeSchema,
  description: z.string().min(1),
  column: z.string().optional(),
  params: z.string().optional(),
});

export const aggregationSchema = z.object({
  name: z.string().min(1),
  grain: z.string().min(1),
  metrics: z.array(z.string()).min(1),
  dimensions: z.array(z.string()).default([]),
});

export const bronzeLayerSchema = z.object({
  sourceType: sourceTypeSchema,
  sourcePath: z.string().min(1, "Source path is required"),
  tableName: z.string().min(1, "Table name is required"),
  format: fileFormatSchema,
  partitionBy: z.string().default("ingestion_date"),
  metadataColumns: z
    .array(z.string())
    .default(["ingestion_timestamp", "source_file", "batch_id"]),
  writeMode: writeModeSchema.default("append"),
  notes: z.string().optional(),
});

export const silverLayerSchema = z.object({
  sourceTable: z.string().min(1, "Source bronze table is required"),
  dedupKeys: z.array(z.string()).min(1, "At least one dedup key is required"),
  qualityRules: z.array(qualityRuleSchema).default([]),
  targetTable: z.string().min(1, "Target table is required"),
  partitionBy: z.string().default("business_date"),
  schemaRules: z.string().optional(),
  writeMode: writeModeSchema.default("merge"),
  notes: z.string().optional(),
});

export const goldLayerSchema = z.object({
  aggregations: z.array(aggregationSchema).min(1, "At least one aggregation is required"),
  targetTables: z.array(z.string()).min(1, "At least one target table is required"),
  zorderColumns: z.array(z.string()).default([]),
  sparkOptimizations: z.object({
    vorder: z.boolean().default(true),
    optimizeWrite: z.boolean().default(true),
    binSize: z.string().default("1g"),
  }),
  powerBiIntent: z.object({
    enabled: z.boolean().default(true),
    semanticModelName: z.string().optional(),
    reportDescription: z.string().optional(),
  }),
  notes: z.string().optional(),
});

export const orchestrationSchema = z
  .object({
    scheduleEnabled: z.boolean().default(true),
    schedule: z.string().optional(),
    processingDateParam: z.string().default("processing_date"),
    retryPolicy: z.object({
      maxRetries: z.number().int().min(0).max(10).default(3),
      backoffSeconds: z.number().int().min(1).default(60),
      alertOnFailure: z.boolean().default(true),
    }),
    notes: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.scheduleEnabled && (!data.schedule || data.schedule.trim().length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["schedule"],
        message: "Schedule is required when pipeline scheduling is enabled",
      });
    }
  });

export const cloudConfigSchema = z.object({
  repoUrl: z.string().url(),
  branch: z.string().default("main"),
});

export const medallionProjectConfigSchema = z.object({
  projectName: z
    .string()
    .min(1, "Project name is required")
    .regex(/^[a-z0-9][a-z0-9-_]*$/i, "Use alphanumeric, hyphens, underscores"),
  environment: environmentSchema,
  deploymentMode: deploymentModeSchema.default("multi-workspace"),
  targetWorkspaceName: z.string().optional(),
  bronze: bronzeLayerSchema,
  silver: silverLayerSchema,
  gold: goldLayerSchema,
  orchestration: orchestrationSchema,
});

export const medallionRunRequestSchema = z.object({
  config: medallionProjectConfigSchema,
  runtime: runtimeModeSchema.default("local"),
  model: z.string().optional(),
  cloud: cloudConfigSchema.optional(),
});

export type Environment = z.infer<typeof environmentSchema>;
export type DeploymentMode = z.infer<typeof deploymentModeSchema>;
export type RuntimeMode = z.infer<typeof runtimeModeSchema>;
export type BronzeLayer = z.infer<typeof bronzeLayerSchema>;
export type SilverLayer = z.infer<typeof silverLayerSchema>;
export type GoldLayer = z.infer<typeof goldLayerSchema>;
export type Orchestration = z.infer<typeof orchestrationSchema>;
export type MedallionProjectConfig = z.infer<typeof medallionProjectConfigSchema>;
export type MedallionRunRequest = z.infer<typeof medallionRunRequestSchema>;
export type CloudConfig = z.infer<typeof cloudConfigSchema>;

export const defaultMedallionConfig: MedallionProjectConfig = {
  projectName: "sales-analytics",
  environment: "dev",
  deploymentMode: "multi-workspace",
  targetWorkspaceName: "",
  bronze: {
    sourceType: "parquet",
    sourcePath: "Files/landing/daily/",
    tableName: "bronze_events_raw",
    format: "parquet",
    partitionBy: "ingestion_date",
    metadataColumns: ["ingestion_timestamp", "source_file", "batch_id"],
    writeMode: "append",
    notes: "",
  },
  silver: {
    sourceTable: "bronze_events_raw",
    dedupKeys: ["event_id"],
    qualityRules: [
      {
        type: "deduplicate",
        description: "Remove duplicates on natural key",
        column: "event_id",
      },
      {
        type: "null-handling",
        description: "Drop rows with null required fields",
        column: "event_id",
      },
    ],
    targetTable: "silver_events",
    partitionBy: "business_date",
    schemaRules: "snake_case columns, standardized timestamps",
    writeMode: "merge",
    notes: "",
  },
  gold: {
    aggregations: [
      {
        name: "daily_summary",
        grain: "day",
        metrics: ["total_events", "avg_value", "distinct_users"],
        dimensions: ["category", "region"],
      },
    ],
    targetTables: ["gold_daily_summary"],
    zorderColumns: ["category", "event_date"],
    sparkOptimizations: {
      vorder: true,
      optimizeWrite: true,
      binSize: "1g",
    },
    powerBiIntent: {
      enabled: true,
      semanticModelName: "gold_analytics",
      reportDescription: "Executive dashboard on gold daily summary",
    },
    notes: "",
  },
  orchestration: {
    scheduleEnabled: true,
    schedule: "Daily at 02:00 UTC",
    processingDateParam: "processing_date",
    retryPolicy: {
      maxRetries: 3,
      backoffSeconds: 60,
      alertOnFailure: true,
    },
    notes: "",
  },
};
