import type { MedallionProjectConfig } from "./schema.js";
import { IMPLEMENTATION_LOG_FORMAT_HELP } from "./implementationLog.js";
import type { ImplementationResource } from "./implementationLog.js";

const PLAN_OUTPUT_SECTIONS = [
  "Architecture Overview",
  "Workspace Layout",
  "Bronze Layer Specification",
  "Silver Layer Specification",
  "Gold Layer Specification",
  "Pipeline Orchestration",
  "Validation Gates",
  "Risks and Mitigations",
] as const;

export function buildMedallionPlanPrompt(config: MedallionProjectConfig): string {
  const configJson = JSON.stringify(config, null, 2);

  return `You are orchestrating a Microsoft Fabric medallion architecture design.

## Skills to use
1. Read and follow the **e2e-medallion-architecture** skill for Bronze/Silver/Gold lakehouse patterns.
2. Use **FabricDataEngineer** agent guidance for cross-workload orchestration when delegating concerns.

## Mode: PLAN ONLY
- Produce a detailed implementation plan.
- Do **NOT** execute REST API calls, \`az rest\`, \`az login\`, notebook deployment, or any Fabric mutations.
- Do **NOT** create workspaces, lakehouses, notebooks, or pipelines in Fabric.
- Focus on what would be built, in what order, with what validation gates.

## User configuration
\`\`\`json
${configJson}
\`\`\`

## Planning requirements
- Respect deployment mode: ${config.deploymentMode}.
- Environment: ${config.environment}.
- Default to separate lakehouses per layer unless single-workspace POC is explicitly chosen; call out governance trade-offs.
- Include workspace naming conventions, lakehouse names, notebook responsibilities, and pipeline orchestration.
- Pipeline scheduling: ${config.orchestration.scheduleEnabled ? `scheduled (${config.orchestration.schedule})` : "manual / on-demand only — no recurring schedule"}.
- Include data quality rules from the Silver configuration.
- Include Gold aggregation and Power BI consumption intent if enabled.
- Include incremental processing and validation steps after each layer.
- Reference Delta Lake, partition strategies, and Spark optimization settings per layer.

## Required output sections
${PLAN_OUTPUT_SECTIONS.map((s, i) => `${i + 1}. **${s}**`).join("\n")}

Write the plan in clear markdown with actionable steps a data engineer can follow.`;
}

export function buildReviewDelegationPrompt(): string {
  return `The medallion architecture implementation plan is in our conversation above.

Delegate to the **senior-staff-engineer** subagent to review that plan.

Ask the subagent to evaluate:
- Multi-workspace vs single-workspace appropriateness
- Layer isolation, RBAC, and lineage
- Data quality gates, idempotency, and incremental patterns
- Spark optimization appropriateness per layer
- Missing validation, rollback, monitoring, or operational concerns

**Output rules (strict):**
- Return ONLY the subagent review — no delegation commentary, no preamble, no "I'll delegate…"
- Keep each risk, gap, and recommendation to **one short title + at most two sentences** of detail
- Cap lists at **6 risks**, **6 gaps**, and **10 recommendations** total
- Group recommendations under ### P0, ### P1, ### P2 headings

Require this exact markdown structure:
## 1. Verdict
**Approve** | **Approve with changes** | **Reject** — one sentence rationale

## 2. Strengths
- **Title** — one sentence

## 3. Risks
- **Title** — one to two sentences

## 4. Gaps
- **Title** — one to two sentences

## 5. Recommendations
### P0
1. **Title** — one sentence action

### P1
1. **Title** — one sentence action

### P2
1. **Title** — one sentence action`;
}

export const SENIOR_STAFF_ENGINEER_SYSTEM_PROMPT = `You are a Senior Staff Engineer specializing in Microsoft Fabric data platform architecture.

Review medallion architecture plans with a rigorous, pragmatic lens. Focus on:
- Scalability and operational excellence at enterprise scale
- Governance, RBAC, workspace isolation, and data lineage
- Data quality enforcement and failure recovery patterns
- Cost/performance trade-offs for Spark configurations per layer
- Gaps in validation, monitoring, alerting, and rollback strategies

Be direct and specific. Reference Fabric best practices and medallion patterns.

**Brevity is required.** No long essays. Each list item is a bold title plus at most two sentences.

Always structure your review exactly as:
## 1. Verdict
**Approve** | **Approve with changes** | **Reject** — one sentence rationale

## 2. Strengths
- **Title** — one sentence

## 3. Risks
- **Title** — one to two sentences (max 6 items)

## 4. Gaps
- **Title** — one to two sentences (max 6 items)

## 5. Recommendations
### P0
1. **Title** — one sentence action

### P1
1. **Title** — one sentence action

### P2
1. **Title** — one sentence action

Max 10 recommendations total. No closing summary paragraph.`;

export type ImplementationRecommendation = {
  id: string;
  title: string;
  detail: string;
  priority: string;
};

export function buildMedallionImplementationPrompt(options: {
  config: MedallionProjectConfig;
  plan: string;
  includedRecommendations: ImplementationRecommendation[];
}): string {
  const configJson = JSON.stringify(options.config, null, 2);
  const recommendationsBlock =
    options.includedRecommendations.length > 0
      ? options.includedRecommendations
          .map(
            (r, i) =>
              `${i + 1}. **[${r.priority}] ${r.title}**${r.detail ? ` — ${r.detail}` : ""}`,
          )
          .join("\n")
      : "None explicitly selected — follow the approved plan and skill defaults.";

  return `You are implementing a Microsoft Fabric medallion architecture end-to-end.

## Mode: EXECUTE
- You **must** execute Fabric mutations: workspaces, lakehouses, notebooks, pipelines, and validation steps.
- Use \`az login\` and \`az rest\` against the Fabric API (\`https://api.fabric.microsoft.com\`) as needed.
- Read and follow the **e2e-medallion-architecture** skill completely.
- Use **spark-authoring-cli** patterns for notebooks and lakehouses.
- Use **FabricDataEngineer** agent guidance for cross-workload orchestration.

## Approved implementation plan
${options.plan}

## User configuration
\`\`\`json
${configJson}
\`\`\`

## Recommendations to incorporate
${recommendationsBlock}

## Execution requirements
1. Respect deployment mode: ${options.config.deploymentMode} and environment: ${options.config.environment}.
2. Pipeline scheduling: ${options.config.orchestration.scheduleEnabled ? `enable schedule (${options.config.orchestration.schedule})` : "manual / on-demand only"}.
3. Power BI: ${options.config.gold.powerBiIntent.enabled ? `create semantic model ${options.config.gold.powerBiIntent.semanticModelName ?? "gold_semantic_model"}` : "skip Power BI — not enabled"}.
4. Execute in order: **Foundation & workspaces → Bronze → Silver → Gold → Pipeline orchestration**.
5. After each phase, validate (row counts, table exists, pipeline runnable) before proceeding.
6. If blocked on auth or permissions, emit an @LOG error line and stop — do not fabricate success.

## Structured logging (required)
${IMPLEMENTATION_LOG_FORMAT_HELP}

Begin implementation now. Emit @LOG lines as you work.`;
}

export function buildMedallionCleanupPrompt(options: {
  config: MedallionProjectConfig;
  createdResources: ImplementationResource[];
  partialLog: string;
}): string {
  const resourcesJson = JSON.stringify(options.createdResources, null, 2);
  const configJson = JSON.stringify(options.config, null, 2);

  return `You are rolling back a partial Microsoft Fabric medallion deployment.

## Mode: CLEANUP / DELETE
- Delete ONLY the resources listed below (and dependencies in safe reverse order).
- Use \`az rest\` against Fabric API. Confirm each deletion with an @LOG line.
- Do **not** delete pre-existing workspaces or items not in the resource list.
- If a resource is already gone, log warning and continue.

## Project configuration
\`\`\`json
${configJson}
\`\`\`

## Resources to delete (newest / leaf-first order)
\`\`\`json
${resourcesJson}
\`\`\`

## Partial implementation log
${options.partialLog.slice(-8000)}

## Structured logging (required)
${IMPLEMENTATION_LOG_FORMAT_HELP}

Delete resources now. Use phase "cleanup" in every @LOG line.`;
}
