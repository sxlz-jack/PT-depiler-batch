import type { TSiteID } from "@ptd/site";

import type { IBatchSearchFilter } from "./types.ts";

function valueToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (typeof value === "object" && value && "name" in value) {
    return String((value as { name?: unknown }).name ?? "");
  }
  return String(value);
}

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  const n = Number(String(value ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Creates a display-only projection.
 * rawResults is never modified.
 */
export function getDisplayResults(rawResults: readonly any[], filter: IBatchSearchFilter) {
  let data = [...rawResults];

  if (filter.siteIds.length > 0) {
    data = data.filter((item) => filter.siteIds.includes(item.site as TSiteID));
  }

  if (filter.categories.length > 0) {
    data = data.filter((item) => filter.categories.includes(valueToString(item.category)));
  }

  switch (filter.sortBy) {
    case "site":
      data.sort((a, b) => valueToString(a.site).localeCompare(valueToString(b.site)));
      break;
    case "title":
      data.sort((a, b) => valueToString(a.title).localeCompare(valueToString(b.title)));
      break;
    case "size":
      data.sort((a, b) => toNumber(b.size) - toNumber(a.size));
      break;
    case "comments":
      data.sort((a, b) => toNumber(b.comments) - toNumber(a.comments));
      break;
    case "original":
    default:
      break;
  }

  return data;
}

export function collectCategories(results: readonly any[]) {
  return Array.from(new Set(results.map((item) => valueToString(item.category)).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b),
  );
}
