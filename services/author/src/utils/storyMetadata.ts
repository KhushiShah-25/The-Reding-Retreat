export type StoryStatus = "draft" | "published";

export function parseStoryTags(value: unknown): string[] {
  const values = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];

  const seen = new Set<string>();
  const tags: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const tag = value.trim().replace(/\s+/g, " ").slice(0, 30);
    const normalized = tag.toLocaleLowerCase();
    if (!tag || seen.has(normalized)) continue;
    seen.add(normalized);
    tags.push(tag);
    if (tags.length === 8) break;
  }
  return tags;
}

export function estimateReadingMinutes(html: string): number {
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/gi, " ")
    .trim();
  const words = text ? text.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 200));
}

export function parseStoryStatus(value: unknown, fallback: StoryStatus = "published"): StoryStatus | undefined {
  if (value === undefined || value === null || value === "") return fallback;
  return value === "draft" || value === "published" ? value : undefined;
}
