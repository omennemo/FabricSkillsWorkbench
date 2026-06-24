import type { MedallionProjectConfig } from "@fabric-workbench/medallion-template";

export type SetupPhase = {
  id: string;
  title: string;
  layerColor: string;
  steps: string[];
};

export function buildSetupPhases(config: MedallionProjectConfig): SetupPhase[] {
  const env = config.environment;
  const project = config.projectName;

  return [
    {
      id: "foundation",
      title: "Foundation & workspaces",
      layerColor: "#0078D4",
      steps: [
        `Confirm deployment mode: ${config.deploymentMode}`,
        config.targetWorkspaceName
          ? `Orchestration workspace: ${config.targetWorkspaceName}`
          : "Create orchestration workspace",
        `Provision ${project}-bronze-${env}, ${project}-silver-${env}, ${project}-gold-${env} workspaces (or single workspace lakehouses)`,
        "Configure Variable Library with workspace and lakehouse IDs",
        "Assign RBAC for pipeline execution principal across workspaces",
      ],
    },
    {
      id: "bronze",
      title: "Bronze layer",
      layerColor: "#CD7F32",
      steps: [
        `Create lakehouse and table ${config.bronze.tableName}`,
        `Ingest from ${config.bronze.sourceType}: ${config.bronze.sourcePath}`,
        `Partition by ${config.bronze.partitionBy}, write mode: ${config.bronze.writeMode}`,
        `Add metadata columns: ${config.bronze.metadataColumns.join(", ")}`,
        "Validate row counts against landing zone files",
      ],
    },
    {
      id: "silver",
      title: "Silver layer",
      layerColor: "#8A8D93",
      steps: [
        `Create ${config.silver.targetTable} with dedup keys: ${config.silver.dedupKeys.join(", ")}`,
        `Apply ${config.silver.qualityRules.length} data quality rules`,
        `Partition by ${config.silver.partitionBy}, write mode: ${config.silver.writeMode}`,
        "Configure schema evolution and quarantine handling",
        "Reconcile Silver row counts vs Bronze distinct keys",
      ],
    },
    {
      id: "gold",
      title: "Gold layer",
      layerColor: "#C4A035",
      steps: [
        `Build aggregations: ${config.gold.aggregations.map((a) => a.name).join(", ")}`,
        config.gold.powerBiIntent.enabled
          ? `Publish semantic model ${config.gold.powerBiIntent.semanticModelName ?? "gold_semantic_model"}`
          : "Skip Power BI semantic model (not enabled)",
        "Optimize for Direct Lake / consumption workloads",
        "Validate aggregates reconcile with Silver",
      ],
    },
    {
      id: "orchestration",
      title: "Pipeline orchestration",
      layerColor: "#117865",
      steps: [
        `Create medallion pipeline for ${project}`,
        config.orchestration.scheduleEnabled
          ? `Schedule: ${config.orchestration.schedule}`
          : "Manual / on-demand trigger only",
        `Parameterize runs with ${config.orchestration.processingDateParam}`,
        `Retry policy: ${config.orchestration.retryPolicy.maxRetries} retries, ${config.orchestration.retryPolicy.backoffSeconds}s backoff`,
        config.orchestration.retryPolicy.alertOnFailure
          ? "Enable failure alerting"
          : "Configure failure notifications",
        "Wire validation gates to fail pipeline on breach",
      ],
    },
  ];
}
