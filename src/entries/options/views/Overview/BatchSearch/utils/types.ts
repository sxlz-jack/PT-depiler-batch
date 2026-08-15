import type { IAdvanceKeywordSearchConfig, TSiteID } from "@ptd/site";

import type { ISearchResultTorrent } from "@/shared/types.ts";

export type TBatchTaskStatus = "pending" | "searching" | "success" | "partial" | "failed" | "cancelled";

export type TBatchSiteStatus = "pending" | "searching" | "success" | "noResults" | "failed";

export interface IBatchSearchSiteTask {
  siteId: TSiteID;
  searchEntryName: string;
  searchEntry: IAdvanceKeywordSearchConfig;

  status: TBatchSiteStatus;
  count: number;
  results: ISearchResultTorrent[];
  statusMsg?: string;
}

export interface IBatchSearchTask {
  id: string;
  keyword: string;

  status: TBatchTaskStatus;

  sites: IBatchSearchSiteTask[];

  /**
   * The exact search results returned by PT-Depiler for this keyword.
   *
   * DO NOT deduplicate, merge, normalize, or sort this array.
   */
  rawResults: ISearchResultTorrent[];

  startedAt?: number;
  finishedAt?: number;
  error?: string;
}

export type TBatchSortKey = "original" | "site" | "title" | "size" | "comments";

export interface IBatchSearchFilter {
  siteIds: TSiteID[];
  categories: string[];
  sortBy: TBatchSortKey;
}

export interface IBatchSearchSession {
  id: string;
  searchPlanKey: string;
  keywords: string[];
  tasks: IBatchSearchTask[];
  concurrency: number;

  status: "idle" | "searching" | "completed" | "cancelled";
  startedAt?: number;
  finishedAt?: number;
}
