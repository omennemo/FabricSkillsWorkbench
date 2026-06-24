import { useMemo, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControlLabel,
  Skeleton,
  Typography,
  alpha,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ReportProblemOutlinedIcon from "@mui/icons-material/ReportProblemOutlined";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import {
  parseReviewMarkdown,
  type ParsedReview,
  type RecommendationItem,
} from "@fabric-workbench/medallion-template";

const priorityColors: Record<RecommendationItem["priority"], string> = {
  P0: "#C50F1F",
  P1: "#CA5010",
  P2: "#5C2D91",
  other: "#605E5C",
};

function verdictColor(verdict: string): "success" | "warning" | "error" | "default" {
  const v = verdict.toLowerCase();
  if (v.includes("reject")) return "error";
  if (v.includes("approve with")) return "warning";
  if (v.includes("approve")) return "success";
  return "default";
}

function ReviewList({
  items,
  emptyLabel,
}: {
  items: { id: string; title: string; detail: string }[];
  emptyLabel: string;
}) {
  if (items.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        {emptyLabel}
      </Typography>
    );
  }

  return (
    <Box component="ul" sx={{ m: 0, pl: 0, listStyle: "none" }}>
      {items.map((item) => (
        <Box
          component="li"
          key={item.id}
          sx={{
            mb: 1.5,
            pb: 1.5,
            borderBottom: "1px solid",
            borderColor: "divider",
            "&:last-child": { mb: 0, pb: 0, borderBottom: "none" },
          }}
        >
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.25 }}>
            {item.title}
          </Typography>
          {item.detail && (
            <Typography variant="body2" color="text.secondary">
              {item.detail}
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
}

export function ReviewAccordionPanel({
  review,
  loading,
  selectedRecommendationIds,
  onSelectionChange,
}: {
  review: string;
  loading?: boolean;
  selectedRecommendationIds: string[];
  onSelectionChange: (ids: string[]) => void;
}) {
  const parsed = useMemo(() => (review ? parseReviewMarkdown(review) : null), [review]);
  const [expanded, setExpanded] = useState<string | false>("recommendations");

  const toggleRecommendation = (id: string) => {
    onSelectionChange(
      selectedRecommendationIds.includes(id)
        ? selectedRecommendationIds.filter((x) => x !== id)
        : [...selectedRecommendationIds, id],
    );
  };

  const selectAllRecommendations = (checked: boolean) => {
    if (!parsed) return;
    onSelectionChange(checked ? parsed.recommendations.map((r) => r.id) : []);
  };

  if (loading && !review) {
    return (
      <Card elevation={0} sx={{ height: "100%", border: "1px solid", borderColor: "divider" }}>
        <CardContent>
          <Skeleton height={32} width="60%" />
          <Skeleton height={48} sx={{ mt: 2 }} />
          <Skeleton height={48} />
          <Skeleton height={48} />
        </CardContent>
      </Card>
    );
  }

  if (!parsed || (!parsed.verdict && parsed.risks.length === 0 && !review)) {
    return (
      <Card elevation={0} sx={{ height: "100%", border: "1px solid", borderColor: "divider" }}>
        <CardContent sx={{ minHeight: 480 }}>
          <Typography color="text.secondary">
            {loading ? "Receiving review…" : "Waiting for output…"}
          </Typography>
        </CardContent>
      </Card>
    );
  }

  const allSelected =
    parsed.recommendations.length > 0 &&
    selectedRecommendationIds.length === parsed.recommendations.length;

  return (
    <Card
      elevation={0}
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <CardContent sx={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 480 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 2, gap: 1 }}>
          <Box sx={{ width: 4, height: 24, bgcolor: "#5C2D91", borderRadius: 1 }} />
          <Typography variant="h6" sx={{ fontWeight: 600, flex: 1 }}>
            Senior Staff Engineer Review
          </Typography>
          {parsed.verdict && (
            <Chip
              label={parsed.verdict}
              size="small"
              color={verdictColor(parsed.verdict)}
              sx={{ fontWeight: 600, maxWidth: 200 }}
            />
          )}
        </Box>

        <Box sx={{ flex: 1, overflow: "auto" }}>
          <Accordion
            expanded={expanded === "risks"}
            onChange={(_, isExpanded) => setExpanded(isExpanded ? "risks" : false)}
            disableGutters
            elevation={0}
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "8px !important",
              mb: 1,
              "&:before": { display: "none" },
            }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <WarningAmberIcon fontSize="small" sx={{ color: "#CA5010" }} />
                <Typography fontWeight={600}>Risks</Typography>
                <Chip label={parsed.risks.length} size="small" variant="outlined" />
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <ReviewList items={parsed.risks} emptyLabel="No risks identified." />
            </AccordionDetails>
          </Accordion>

          <Accordion
            expanded={expanded === "gaps"}
            onChange={(_, isExpanded) => setExpanded(isExpanded ? "gaps" : false)}
            disableGutters
            elevation={0}
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "8px !important",
              mb: 1,
              "&:before": { display: "none" },
            }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <ReportProblemOutlinedIcon fontSize="small" sx={{ color: "#D13438" }} />
                <Typography fontWeight={600}>Gaps</Typography>
                <Chip label={parsed.gaps.length} size="small" variant="outlined" />
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <ReviewList items={parsed.gaps} emptyLabel="No gaps identified." />
            </AccordionDetails>
          </Accordion>

          <Accordion
            expanded={expanded === "recommendations"}
            onChange={(_, isExpanded) => setExpanded(isExpanded ? "recommendations" : false)}
            disableGutters
            elevation={0}
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "8px !important",
              "&:before": { display: "none" },
            }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flex: 1, pr: 1 }}>
                <LightbulbOutlinedIcon fontSize="small" sx={{ color: "#5C2D91" }} />
                <Typography fontWeight={600}>Recommendations</Typography>
                <Chip
                  label={`${selectedRecommendationIds.length}/${parsed.recommendations.length}`}
                  size="small"
                  variant="outlined"
                />
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              {parsed.recommendations.length > 0 && (
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={allSelected}
                      indeterminate={
                        selectedRecommendationIds.length > 0 && !allSelected
                      }
                      onChange={(_, checked) => selectAllRecommendations(checked)}
                    />
                  }
                  label={
                    <Typography variant="body2" fontWeight={600}>
                      Include all recommendations
                    </Typography>
                  }
                  sx={{ mb: 1, ml: 0 }}
                />
              )}
              <Box component="ul" sx={{ m: 0, pl: 0, listStyle: "none" }}>
                {parsed.recommendations.map((item) => {
                  const checked = selectedRecommendationIds.includes(item.id);
                  return (
                    <Box
                      component="li"
                      key={item.id}
                      sx={{
                        mb: 1,
                        p: 1.25,
                        borderRadius: 1.5,
                        border: "1px solid",
                        borderColor: checked ? alpha("#5C2D91", 0.35) : "divider",
                        bgcolor: checked ? alpha("#5C2D91", 0.04) : "transparent",
                      }}
                    >
                      <FormControlLabel
                        control={
                          <Checkbox
                            size="small"
                            checked={checked}
                            onChange={() => toggleRecommendation(item.id)}
                          />
                        }
                        label={
                          <Box>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.25 }}>
                              <Chip
                                label={item.priority}
                                size="small"
                                sx={{
                                  height: 20,
                                  fontSize: "0.65rem",
                                  fontWeight: 700,
                                  bgcolor: alpha(priorityColors[item.priority], 0.12),
                                  color: priorityColors[item.priority],
                                }}
                              />
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {item.title}
                              </Typography>
                            </Box>
                            {item.detail && (
                              <Typography variant="body2" color="text.secondary">
                                {item.detail}
                              </Typography>
                            )}
                          </Box>
                        }
                        sx={{ alignItems: "flex-start", m: 0, width: "100%" }}
                      />
                    </Box>
                  );
                })}
              </Box>
              {parsed.recommendations.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  No recommendations yet.
                </Typography>
              )}
            </AccordionDetails>
          </Accordion>
        </Box>
      </CardContent>
    </Card>
  );
}

export type { ParsedReview };
