import {
  Box,
  Button,
  Divider,
  FormControlLabel,
  MenuItem,
  Switch,
  Typography,
  IconButton,
  Chip,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { layerAccents } from "../../theme/fabricTheme";
import type { MedallionProjectConfig } from "@fabric-workbench/medallion-template";
import { CommaSeparatedField } from "./CommaSeparatedField";
import { FormSelectField, FormTextField } from "./FormControls";
import { fieldInfo } from "./fieldInfo";
import { FormFields, FormRow, StepCard } from "./FormLayout";

export function ProjectStep() {
  const { register, control, formState: { errors } } = useFormContext<MedallionProjectConfig>();

  return (
    <StepCard
      title="Project & Deployment"
      subtitle="Define project identity and workspace deployment strategy."
    >
      <FormFields>
        <FormRow columns="minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)">
          <FormTextField
            label="Project name"
            info={fieldInfo.projectName}
            {...register("projectName")}
            error={!!errors.projectName}
            helperText={errors.projectName?.message ?? " "}
            FormHelperTextProps={{ sx: { minHeight: 20, m: 0 } }}
          />
          <Controller
            name="environment"
            control={control}
            render={({ field }) => (
              <FormSelectField label="Environment" info={fieldInfo.environment} {...field} helperText=" ">
                <MenuItem value="dev">Development</MenuItem>
                <MenuItem value="test">Test</MenuItem>
                <MenuItem value="prod">Production</MenuItem>
              </FormSelectField>
            )}
          />
          <Controller
            name="deploymentMode"
            control={control}
            render={({ field }) => (
              <FormSelectField label="Deployment mode" info={fieldInfo.deploymentMode} {...field} helperText=" ">
                <MenuItem value="multi-workspace">Multi-workspace (recommended)</MenuItem>
                <MenuItem value="single-workspace">Single workspace (POC)</MenuItem>
              </FormSelectField>
            )}
          />
        </FormRow>
        <FormRow>
          <FormTextField
            label="Target workspace name (optional)"
            info={fieldInfo.targetWorkspaceName}
            placeholder="e.g. sales-analytics-dev"
            slotProps={{ inputLabel: { shrink: true } }}
            {...register("targetWorkspaceName")}
            helperText="Leave blank to use default naming: {project}-{layer}-{env}"
          />
        </FormRow>
      </FormFields>
    </StepCard>
  );
}

export function BronzeStep() {
  const { register, control, formState: { errors } } = useFormContext<MedallionProjectConfig>();

  return (
    <StepCard
      layer="bronze"
      title="Bronze Layer"
      subtitle="Raw ingestion — land data with metadata columns and append-only writes."
    >
      <FormFields>
        <FormRow columns="repeat(3, minmax(0, 1fr))">
          <Controller
            name="bronze.sourceType"
            control={control}
            render={({ field }) => (
              <FormSelectField label="Source type" info={fieldInfo.bronzeSourceType} {...field}>
                <MenuItem value="csv">CSV</MenuItem>
                <MenuItem value="parquet">Parquet</MenuItem>
                <MenuItem value="json">JSON</MenuItem>
                <MenuItem value="pipeline-copy">Pipeline Copy</MenuItem>
                <MenuItem value="onelake-shortcut">OneLake Shortcut</MenuItem>
                <MenuItem value="other">Other</MenuItem>
              </FormSelectField>
            )}
          />
          <Controller
            name="bronze.format"
            control={control}
            render={({ field }) => (
              <FormSelectField label="File format" info={fieldInfo.bronzeFormat} {...field}>
                <MenuItem value="csv">CSV</MenuItem>
                <MenuItem value="parquet">Parquet</MenuItem>
                <MenuItem value="json">JSON</MenuItem>
                <MenuItem value="delta">Delta</MenuItem>
                <MenuItem value="other">Other</MenuItem>
              </FormSelectField>
            )}
          />
          <Controller
            name="bronze.writeMode"
            control={control}
            render={({ field }) => (
              <FormSelectField label="Write mode" info={fieldInfo.bronzeWriteMode} {...field}>
                <MenuItem value="append">Append</MenuItem>
                <MenuItem value="overwrite">Overwrite</MenuItem>
                <MenuItem value="merge">Merge</MenuItem>
              </FormSelectField>
            )}
          />
        </FormRow>
        <FormRow columns="repeat(2, minmax(0, 1fr))">
          <FormTextField
            label="Source path"
            info={fieldInfo.bronzeSourcePath}
            {...register("bronze.sourcePath")}
            error={!!errors.bronze?.sourcePath}
            helperText={errors.bronze?.sourcePath?.message ?? "e.g. Files/landing/daily/"}
          />
          <FormTextField
            label="Bronze table name"
            info={fieldInfo.bronzeTableName}
            {...register("bronze.tableName")}
            error={!!errors.bronze?.tableName}
            helperText={errors.bronze?.tableName?.message ?? " "}
            FormHelperTextProps={{ sx: { minHeight: 20, m: 0 } }}
          />
        </FormRow>
        <FormRow columns="repeat(2, minmax(0, 1fr))">
          <FormTextField label="Partition column" info={fieldInfo.bronzePartitionBy} {...register("bronze.partitionBy")} />
          <CommaSeparatedField
            name="bronze.metadataColumns"
            label="Metadata columns (comma-separated)"
            info={fieldInfo.bronzeMetadataColumns}
            helperText="Default: ingestion_timestamp, source_file, batch_id"
          />
        </FormRow>
        <FormRow>
          <FormTextField multiline rows={2} label="Notes" {...register("bronze.notes")} />
        </FormRow>
      </FormFields>
    </StepCard>
  );
}

export function SilverStep() {
  const { register, control, formState: { errors } } = useFormContext<MedallionProjectConfig>();
  const { fields, append, remove } = useFieldArray({ control, name: "silver.qualityRules" });

  return (
    <StepCard
      layer="silver"
      title="Silver Layer"
      subtitle="Cleaned, validated, conformed data with quality enforcement."
    >
      <FormFields>
        <FormRow columns="repeat(2, minmax(0, 1fr))">
          <FormTextField
            label="Source bronze table"
            info={fieldInfo.silverSourceTable}
            {...register("silver.sourceTable")}
            error={!!errors.silver?.sourceTable}
            helperText={errors.silver?.sourceTable?.message ?? " "}
            FormHelperTextProps={{ sx: { minHeight: 20, m: 0 } }}
          />
          <FormTextField
            label="Silver target table"
            info={fieldInfo.silverTargetTable}
            {...register("silver.targetTable")}
            error={!!errors.silver?.targetTable}
            helperText={errors.silver?.targetTable?.message ?? " "}
            FormHelperTextProps={{ sx: { minHeight: 20, m: 0 } }}
          />
        </FormRow>
        <FormRow columns="minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)">
          <CommaSeparatedField
            name="silver.dedupKeys"
            label="Dedup keys (comma-separated)"
            info={fieldInfo.silverDedupKeys}
            helperText="Natural or composite keys for deduplication"
          />
          <FormTextField label="Partition by" info={fieldInfo.silverPartitionBy} {...register("silver.partitionBy")} />
          <Controller
            name="silver.writeMode"
            control={control}
            render={({ field }) => (
              <FormSelectField label="Write mode" info={fieldInfo.silverWriteMode} {...field}>
                <MenuItem value="append">Append</MenuItem>
                <MenuItem value="overwrite">Overwrite</MenuItem>
                <MenuItem value="merge">Merge</MenuItem>
              </FormSelectField>
            )}
          />
        </FormRow>
        <FormRow>
          <FormTextField
            label="Schema rules"
            info={fieldInfo.silverSchemaRules}
            {...register("silver.schemaRules")}
            helperText="e.g. snake_case columns, standardized timestamps"
          />
        </FormRow>
      </FormFields>

      <Divider sx={{ my: 3 }} />
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={600}>
          Quality rules
        </Typography>
        <Button
          size="small"
          startIcon={<AddIcon />}
          onClick={() => append({ type: "custom", description: "" })}
        >
          Add rule
        </Button>
      </Box>
      {fields.map((field, index) => (
        <FormRow
          key={field.id}
          columns="minmax(0, 1fr) minmax(0, 1fr) minmax(0, 2fr) auto"
        >
          <Controller
            name={`silver.qualityRules.${index}.type`}
            control={control}
            render={({ field: f }) => (
              <FormSelectField label="Type" {...f}>
                <MenuItem value="deduplicate">Deduplicate</MenuItem>
                <MenuItem value="null-handling">Null handling</MenuItem>
                <MenuItem value="range-validation">Range validation</MenuItem>
                <MenuItem value="constraint">Constraint</MenuItem>
                <MenuItem value="custom">Custom</MenuItem>
              </FormSelectField>
            )}
          />
          <FormTextField label="Column" {...register(`silver.qualityRules.${index}.column`)} />
          <FormTextField
            label="Description"
            {...register(`silver.qualityRules.${index}.description`)}
          />
          <IconButton onClick={() => remove(index)} color="error" sx={{ mt: 0.5 }}>
            <DeleteIcon />
          </IconButton>
        </FormRow>
      ))}
    </StepCard>
  );
}

export function GoldStep() {
  const { register, control, watch } = useFormContext<MedallionProjectConfig>();
  const powerBiEnabled = watch("gold.powerBiIntent.enabled");
  const { fields, append, remove } = useFieldArray({ control, name: "gold.aggregations" });

  return (
    <StepCard
      layer="gold"
      title="Gold Layer"
      subtitle="Read-optimized aggregates for analytics and Power BI consumption."
    >
      <FormFields>
        <FormRow columns="repeat(2, minmax(0, 1fr))">
          <CommaSeparatedField
            name="gold.targetTables"
            label="Target tables (comma-separated)"
            info={fieldInfo.goldTargetTables}
            helperText="Gold Delta table names"
          />
          <CommaSeparatedField
            name="gold.zorderColumns"
            label="ZORDER columns (comma-separated)"
            info={fieldInfo.goldZorderColumns}
          />
        </FormRow>
      </FormFields>

      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2, mt: 3 }}>
        <Typography variant="subtitle1" fontWeight={600}>
          Aggregations
        </Typography>
        <Button
          size="small"
          startIcon={<AddIcon />}
          onClick={() =>
            append({ name: "", grain: "day", metrics: ["count"], dimensions: [] })
          }
        >
          Add aggregation
        </Button>
      </Box>
      {fields.map((field, index) => (
        <Box
          key={field.id}
          sx={{
            mb: 2,
            p: 2,
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 1,
          }}
        >
          <FormRow columns="minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto">
            <FormTextField label="Name" info={fieldInfo.goldAggregationName} {...register(`gold.aggregations.${index}.name`)} />
            <FormTextField label="Grain" info={fieldInfo.goldAggregationGrain} {...register(`gold.aggregations.${index}.grain`)} />
            <CommaSeparatedField
              name={`gold.aggregations.${index}.metrics`}
              label="Metrics (comma-separated)"
              info={fieldInfo.goldAggregationMetrics}
            />
            <IconButton onClick={() => remove(index)} color="error" sx={{ mt: 0.5 }}>
              <DeleteIcon />
            </IconButton>
          </FormRow>
        </Box>
      ))}

      <Divider sx={{ my: 3 }} />
      <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
        Spark optimizations
      </Typography>
      <FormFields>
        <FormRow columns="repeat(3, minmax(0, 1fr))">
          <Controller
            name="gold.sparkOptimizations.vorder"
            control={control}
            render={({ field }) => (
              <FormSelectField
                label="V-Order"
                info={fieldInfo.goldVorder}
                value={field.value ? "true" : "false"}
                onChange={(e) => field.onChange(e.target.value === "true")}
              >
                <MenuItem value="true">Enabled</MenuItem>
                <MenuItem value="false">Disabled</MenuItem>
              </FormSelectField>
            )}
          />
          <Controller
            name="gold.sparkOptimizations.optimizeWrite"
            control={control}
            render={({ field }) => (
              <FormSelectField
                label="Optimize Write"
                info={fieldInfo.goldOptimizeWrite}
                value={field.value ? "true" : "false"}
                onChange={(e) => field.onChange(e.target.value === "true")}
              >
                <MenuItem value="true">Enabled</MenuItem>
                <MenuItem value="false">Disabled</MenuItem>
              </FormSelectField>
            )}
          />
          <FormTextField label="Bin size" info={fieldInfo.goldBinSize} {...register("gold.sparkOptimizations.binSize")} />
        </FormRow>
      </FormFields>

      <Divider sx={{ my: 3 }} />
      <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
        Power BI intent
      </Typography>
      <FormFields>
        <FormRow columns="repeat(3, minmax(0, 1fr))">
          <Controller
            name="gold.powerBiIntent.enabled"
            control={control}
            render={({ field }) => (
              <FormSelectField
                label="Connect Power BI"
                info={fieldInfo.goldPowerBi}
                value={field.value ? "true" : "false"}
                onChange={(e) => field.onChange(e.target.value === "true")}
              >
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </FormSelectField>
            )}
          />
          <FormTextField
            label="Semantic model name"
            info={fieldInfo.goldSemanticModel}
            {...register("gold.powerBiIntent.semanticModelName")}
            disabled={!powerBiEnabled}
          />
          <FormTextField
            label="Report description"
            info={fieldInfo.goldReportDescription}
            {...register("gold.powerBiIntent.reportDescription")}
            disabled={!powerBiEnabled}
          />
        </FormRow>
      </FormFields>
    </StepCard>
  );
}

export function OrchestrationStep() {
  const { register, control, watch, formState: { errors } } = useFormContext<MedallionProjectConfig>();
  const scheduleEnabled = watch("orchestration.scheduleEnabled");

  return (
    <StepCard
      title="Pipeline Orchestration"
      subtitle="Configure scheduling, parameters, and error handling for Bronze → Silver → Gold."
    >
      <Box
        sx={{
          mb: 3,
          p: 2,
          borderRadius: 1,
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "action.hover",
        }}
      >
        <Controller
          name="orchestration.scheduleEnabled"
          control={control}
          render={({ field }) => (
            <FormControlLabel
              control={
                <Switch
                  checked={field.value}
                  onChange={(e) => field.onChange(e.target.checked)}
                  color="primary"
                />
              }
              label={
                <Box>
                  <Typography variant="subtitle2" fontWeight={600}>
                    Enable recurring schedule
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Turn off for manual / on-demand pipeline runs only
                  </Typography>
                </Box>
              }
            />
          )}
        />
      </Box>

      <FormFields>
        {scheduleEnabled ? (
          <FormRow columns="repeat(2, minmax(0, 1fr))">
            <FormTextField
              label="Schedule"
              info={fieldInfo.schedule}
              {...register("orchestration.schedule")}
              error={!!errors.orchestration?.schedule}
              helperText={errors.orchestration?.schedule?.message ?? "e.g. Daily at 02:00 UTC"}
            />
            <FormTextField
              label="Processing date parameter"
              info={fieldInfo.processingDateParam}
              {...register("orchestration.processingDateParam")}
            />
          </FormRow>
        ) : (
          <>
            <Box>
              <Chip
                label="Manual / on-demand — pipeline will be created without a recurring trigger"
                color="default"
                variant="outlined"
                sx={{ fontWeight: 500 }}
              />
            </Box>
            <FormRow>
              <FormTextField
                label="Processing date parameter"
                info={fieldInfo.processingDateParam}
                {...register("orchestration.processingDateParam")}
              />
            </FormRow>
          </>
        )}
        <FormRow columns="repeat(3, minmax(0, 1fr))">
          <FormTextField
            type="number"
            label="Max retries"
            info={fieldInfo.maxRetries}
            {...register("orchestration.retryPolicy.maxRetries", { valueAsNumber: true })}
          />
          <FormTextField
            type="number"
            label="Backoff (seconds)"
            info={fieldInfo.backoffSeconds}
            {...register("orchestration.retryPolicy.backoffSeconds", { valueAsNumber: true })}
          />
          <Controller
            name="orchestration.retryPolicy.alertOnFailure"
            control={control}
            render={({ field }) => (
              <FormSelectField
                label="Alert on failure"
                info={fieldInfo.alertOnFailure}
                value={field.value ? "true" : "false"}
                onChange={(e) => field.onChange(e.target.value === "true")}
              >
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </FormSelectField>
            )}
          />
        </FormRow>
        <FormRow>
          <FormTextField multiline rows={2} label="Notes" {...register("orchestration.notes")} />
        </FormRow>
      </FormFields>
    </StepCard>
  );
}

export function ReviewStep({ config }: { config: MedallionProjectConfig }) {
  return (
    <StepCard
      title="Review Configuration"
      subtitle="Confirm inputs before generating the implementation plan."
    >
      <Box
        component="pre"
        sx={{
          bgcolor: "action.hover",
          p: 2,
          borderRadius: 1,
          overflow: "auto",
          fontSize: "0.8rem",
          maxHeight: 480,
        }}
      >
        {JSON.stringify(config, null, 2)}
      </Box>
      <Box sx={{ mt: 2, display: "flex", gap: 1, flexWrap: "wrap" }}>
        <Chip label={`Env: ${config.environment}`} size="small" />
        <Chip label={config.deploymentMode} size="small" />
        <Chip label={`Bronze: ${config.bronze.tableName}`} size="small" sx={{ borderColor: layerAccents.bronze }} variant="outlined" />
        <Chip label={`Silver: ${config.silver.targetTable}`} size="small" sx={{ borderColor: layerAccents.silver }} variant="outlined" />
        <Chip label={`Gold: ${config.gold.targetTables.join(", ")}`} size="small" sx={{ borderColor: layerAccents.gold }} variant="outlined" />
        <Chip
          label={
            config.orchestration.scheduleEnabled
              ? `Schedule: ${config.orchestration.schedule}`
              : "Manual / on-demand"
          }
          size="small"
        />
      </Box>
    </StepCard>
  );
}
