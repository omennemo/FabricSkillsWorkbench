/** Hover explanations for medallion wizard form fields. */
export const fieldInfo = {
  projectName:
    "Short identifier used in workspace, lakehouse, and notebook naming (e.g. sales-analytics-bronze-dev).",
  environment:
    "Target deployment tier. Controls naming suffixes and governance expectations for dev, test, or production.",
  deploymentMode:
    "Multi-workspace isolates Bronze, Silver, and Gold in separate workspaces (recommended). Single-workspace keeps all layers in one workspace for POCs.",
  targetWorkspaceName:
    "Optional override for the base workspace name. Leave blank to auto-generate from project name and environment.",

  bronzeSourceType:
    "How raw data enters the Bronze layer: file formats, pipeline copy from external sources, or OneLake shortcuts.",
  bronzeFormat:
    "On-disk format of landed files before Delta conversion (CSV, Parquet, JSON, etc.).",
  bronzeWriteMode:
    "Append adds new batches; overwrite replaces partitions; merge upserts on keys.",
  bronzeSourcePath:
    "Lakehouse-relative path under Files/ where raw data is staged before Spark reads it.",
  bronzeTableName:
    "Delta table name in the Bronze lakehouse (e.g. bronze_events_raw).",
  bronzePartitionBy:
    "Column used to partition Bronze data — typically ingestion_date for audit and reprocessing.",
  bronzeMetadataColumns:
    "Tracking columns added at ingest time: timestamp, source file, and batch ID for lineage.",

  silverSourceTable:
    "Bronze Delta table read by the Silver transformation notebook.",
  silverTargetTable:
    "Cleaned Delta table written in the Silver lakehouse.",
  silverDedupKeys:
    "Natural or composite key used to remove duplicate records during Silver processing.",
  silverPartitionBy:
    "Business-date column for Silver partitioning (e.g. business_date or event_date).",
  silverWriteMode:
    "Merge is typical for Silver upserts; append or overwrite for full reload patterns.",
  silverSchemaRules:
    "Conventions applied in Silver: column naming, type casting, and timestamp standardization.",

  goldTargetTables:
    "Curated Delta tables in the Gold lakehouse consumed by analytics and Power BI.",
  goldZorderColumns:
    "Columns for ZORDER optimization — improves filter performance on frequently queried dimensions.",
  goldAggregationName:
    "Logical name for this aggregation dataset (e.g. daily_summary).",
  goldAggregationGrain:
    "Time or business grain: day, week, month, or custom dimension grouping.",
  goldAggregationMetrics:
    "Measures to pre-compute: counts, sums, averages, distinct counts, etc.",
  goldVorder:
    "V-Order applies Fabric columnar sort on Parquet files — dramatically improves Direct Lake and SQL endpoint read performance in Gold.",
  goldOptimizeWrite:
    "Coalesces small files into optimally sized ~1 GB files during write, reducing file count and scan cost.",
  goldBinSize:
    "Target file size for optimize-write bin packing (e.g. 1g). Larger bins suit read-heavy Gold tables.",
  goldPowerBi:
    "Whether to plan a Direct Lake semantic model and report on top of Gold tables.",
  goldSemanticModel:
    "Display name for the Power BI semantic model connected to the Gold lakehouse SQL endpoint.",
  goldReportDescription:
    "Intended audience and visuals for the Power BI report built on Gold data.",

  scheduleEnabled:
    "Enable a recurring pipeline trigger, or leave off for manual / on-demand runs only.",
  schedule:
    "Cron-style or descriptive schedule for the orchestration pipeline (e.g. Daily at 02:00 UTC).",
  processingDateParam:
    "Pipeline parameter passed to notebooks — typically yesterday's date for incremental loads.",
  maxRetries:
    "Number of retry attempts for a failed pipeline activity before marking the run as failed.",
  backoffSeconds:
    "Wait time between retry attempts for transient Spark or network failures.",
  alertOnFailure:
    "Whether to trigger notifications when a pipeline run fails after all retries.",
} as const;
