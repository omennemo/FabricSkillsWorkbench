export type ReviewListItem = {
  id: string;
  title: string;
  detail: string;
};

export type RecommendationItem = ReviewListItem & {
  priority: "P0" | "P1" | "P2" | "other";
};

export type ParsedReview = {
  verdict: string;
  strengths: ReviewListItem[];
  risks: ReviewListItem[];
  gaps: ReviewListItem[];
  recommendations: RecommendationItem[];
  rawPreamble: string;
};

function slugify(text: string, index: number): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return slug ? `${slug}-${index}` : `item-${index}`;
}

function stripDelegationPreamble(text: string): string {
  const markers = [
    /\n##\s*1\.\s*Verdict/i,
    /\n##\s*Verdict/i,
    /\n\*\*Verdict\*\*/i,
    /\n---\s*\n##\s*1\.\s*Verdict/i,
  ];
  for (const marker of markers) {
    const match = text.match(marker);
    if (match?.index !== undefined) {
      return text.slice(match.index).replace(/^\n+/, "");
    }
  }
  return text;
}

function extractSection(body: string, headingPattern: RegExp): string {
  const match = body.match(headingPattern);
  if (match?.index !== undefined) {
    const start = match.index + match[0].length;
    const rest = body.slice(start);
    const nextHeading = rest.search(/\n##\s*\d+\.\s+/);
    return (nextHeading === -1 ? rest : rest.slice(0, nextHeading)).trim();
  }
  return "";
}

function parseVerdict(body: string): string {
  const section = extractSection(body, /##\s*1\.\s*Verdict\s*\n/i);
  if (!section) return "";
  const bold = section.match(/\*\*(.+?)\*\*/);
  if (bold) return bold[1].trim();
  return section.split("\n")[0]?.replace(/^#+\s*/, "").trim() ?? "";
}

function parseBulletItems(section: string, prefix: string): ReviewListItem[] {
  if (!section.trim()) return [];

  const items: ReviewListItem[] = [];
  const lines = section.split("\n");
  let current: { title: string; detailLines: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    items.push({
      id: slugify(current.title, items.length),
      title: current.title,
      detail: current.detailLines.join(" ").trim(),
    });
    current = null;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("###")) continue;

    const boldBullet = trimmed.match(/^[-*]\s+\*\*(.+?)\*\*\s*(.*)$/);
    if (boldBullet) {
      flush();
      current = { title: boldBullet[1].trim(), detailLines: [boldBullet[2].trim()] };
      continue;
    }

    const numberedBold = trimmed.match(/^\d+\.\s+\*\*(.+?)\*\*\s*(.*)$/);
    if (numberedBold) {
      flush();
      current = { title: numberedBold[1].trim(), detailLines: [numberedBold[2].trim()] };
      continue;
    }

    const plainBullet = trimmed.match(/^[-*]\s+(.+)$/);
    if (plainBullet) {
      flush();
      current = { title: plainBullet[1].slice(0, 120), detailLines: [] };
      continue;
    }

    const plainNumbered = trimmed.match(/^\d+\.\s+(.+)$/);
    if (plainNumbered) {
      flush();
      const text = plainNumbered[1].trim();
      const inlineBold = text.match(/^\*\*(.+?)\*\*\s*(.*)$/);
      if (inlineBold) {
        current = { title: inlineBold[1].trim(), detailLines: [inlineBold[2].trim()] };
      } else {
        current = { title: text.slice(0, 120), detailLines: [] };
      }
      continue;
    }

    if (current && trimmed) {
      current.detailLines.push(trimmed);
    }
  }

  flush();
  return items;
}

function parseRecommendations(section: string): RecommendationItem[] {
  if (!section.trim()) return [];

  const items: RecommendationItem[] = [];
  let currentPriority: RecommendationItem["priority"] = "other";
  const lines = section.split("\n");
  let current: { title: string; detailLines: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    items.push({
      id: slugify(current.title, items.length),
      title: current.title,
      detail: current.detailLines.join(" ").trim(),
      priority: currentPriority,
    });
    current = null;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const priorityHeading = trimmed.match(/^###\s*(P[012])\b/i);
    if (priorityHeading) {
      flush();
      currentPriority = priorityHeading[1].toUpperCase() as RecommendationItem["priority"];
      continue;
    }

    const numberedBold = trimmed.match(/^\d+\.\s+\*\*(.+?)\*\*\s*(.*)$/);
    if (numberedBold) {
      flush();
      current = { title: numberedBold[1].trim(), detailLines: [numberedBold[2].trim()] };
      continue;
    }

    const plainNumbered = trimmed.match(/^\d+\.\s+(.+)$/);
    if (plainNumbered) {
      flush();
      const text = plainNumbered[1].trim();
      const inlineBold = text.match(/^\*\*(.+?)\*\*\s*(.*)$/);
      if (inlineBold) {
        current = { title: inlineBold[1].trim(), detailLines: [inlineBold[2].trim()] };
      } else {
        current = { title: text.slice(0, 120), detailLines: [] };
      }
      continue;
    }

    if (current && trimmed && !trimmed.startsWith("**Bottom line")) {
      current.detailLines.push(trimmed);
    }
  }

  flush();
  return items;
}

export function parseReviewMarkdown(review: string): ParsedReview {
  const rawPreamble = review.slice(0, review.search(/##\s*1\.\s*Verdict/i) ?? 0).trim();
  const body = stripDelegationPreamble(review);

  const strengthsSection = extractSection(body, /##\s*2\.\s*Strengths\s*\n/i);
  const risksSection = extractSection(body, /##\s*3\.\s*Risks\s*\n/i);
  const gapsSection = extractSection(body, /##\s*4\.\s*Gaps\s*\n/i);
  const recommendationsSection = extractSection(body, /##\s*5\.\s*Recommendations\s*\n/i);

  return {
    verdict: parseVerdict(body),
    strengths: parseBulletItems(strengthsSection, "strength"),
    risks: parseBulletItems(risksSection, "risk"),
    gaps: parseBulletItems(gapsSection, "gap"),
    recommendations: parseRecommendations(recommendationsSection),
    rawPreamble,
  };
}
