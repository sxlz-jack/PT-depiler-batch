import PQueue from "p-queue";
import { nanoid } from "nanoid";
import { EResultParseStatus, type IAdvanceKeywordSearchConfig, type TSiteID } from "@ptd/site";

import { sendMessage } from "@/messages.ts";
import { useMetadataStore } from "@/options/stores/metadata.ts";
import type { ISearchResultTorrent } from "@/shared/types.ts";

import type { IBatchSearchSession, IBatchSearchSiteTask, IBatchSearchTask } from "./types.ts";

interface SearchSolution {
  id: string;
  solutions: Array<{
    siteId: TSiteID;
    searchEntries: Record<string, IAdvanceKeywordSearchConfig>;
  }>;
}

export interface IBatchSearchEvents {
  onSession?: (session: IBatchSearchSession) => void;
  onTask?: (task: IBatchSearchTask) => void;
}

function makeTask(keyword: string, solution: SearchSolution, siteIds: TSiteID[]): IBatchSearchTask {
  const sites: IBatchSearchSiteTask[] = [];

  for (const solutionItem of solution.solutions) {
    if (!siteIds.includes(solutionItem.siteId)) continue;

    for (const [searchEntryName, searchEntry] of Object.entries(solutionItem.searchEntries)) {
      sites.push({
        siteId: solutionItem.siteId,
        searchEntryName,
        searchEntry,
        status: "pending",
        count: 0,
        results: [],
      });
    }
  }

  return {
    id: nanoid(),
    keyword,
    status: "pending",
    sites,
    rawResults: [],
  };
}

async function searchSite(task: IBatchSearchTask, siteTask: IBatchSearchSiteTask): Promise<void> {
  siteTask.status = "searching";

  try {
    const response = await sendMessage("getSiteSearchResult", {
      keyword: task.keyword,
      siteId: siteTask.siteId,
      searchEntry: siteTask.searchEntry,
    });

    const data = Array.isArray(response.data) ? response.data : [];

    // Intentionally preserve the site response exactly as returned.
    siteTask.results.push(...(data as ISearchResultTorrent[]));
    siteTask.count = data.length;

    if (response.statusMsg) siteTask.statusMsg = response.statusMsg;

    if (response.status === EResultParseStatus.noResults || data.length === 0) {
      siteTask.status = "noResults";
    } else {
      siteTask.status = "success";
    }

    // Do not deduplicate, normalize, or sort.
    task.rawResults.push(...(data as ISearchResultTorrent[]));
  } catch (error) {
    siteTask.status = "failed";
    siteTask.statusMsg = error instanceof Error ? error.message : String(error);
  }
}

function updateTaskStatus(task: IBatchSearchTask) {
  if (task.sites.some((site) => site.status === "searching" || site.status === "pending")) {
    task.status = "searching";
    return;
  }

  const failed = task.sites.some((site) => site.status === "failed");
  const success = task.sites.some((site) => site.status === "success");

  if (failed && success) task.status = "partial";
  else if (failed) task.status = "failed";
  else task.status = "success";
}

export class BatchSearchManager {
  private queue: PQueue | undefined;
  private cancelled = false;

  constructor(private readonly events: IBatchSearchEvents = {}) {}

  cancel() {
    this.cancelled = true;
    this.queue?.clear();
  }

  async run(
    keywords: string[],
    searchPlanKey: string,
    siteIds: TSiteID[],
    concurrency: number,
  ): Promise<IBatchSearchSession> {
    const metadataStore = useMetadataStore();
    const solution = (await metadataStore.getSearchSolution(searchPlanKey)) as SearchSolution | null;

    if (!solution) {
      throw new Error(`搜索方案 [${searchPlanKey}] 不存在`);
    }

    if (!solution.solutions?.length) {
      throw new Error("搜索方案没有可用站点");
    }

    const normalizedKeywords = keywords.map((item) => item.trim()).filter(Boolean);

    const tasks = normalizedKeywords.map((keyword) => makeTask(keyword, solution, siteIds));

    if (tasks.some((task) => task.sites.length === 0)) {
      throw new Error("至少有一个电视剧没有匹配到可用站点，请检查站点选择");
    }

    this.cancelled = false;
    this.queue = new PQueue({ concurrency: Math.max(1, Math.min(5, concurrency)) });

    const session: IBatchSearchSession = {
      id: nanoid(),
      searchPlanKey,
      keywords: normalizedKeywords,
      tasks,
      concurrency: this.queue.concurrency,
      status: "searching",
      startedAt: Date.now(),
    };

    this.events.onSession?.(session);

    for (const task of tasks) {
      this.queue.add(async () => {
        if (this.cancelled) {
          task.status = "cancelled";
          this.events.onTask?.(task);
          return;
        }

        task.status = "searching";
        task.startedAt = Date.now();
        this.events.onTask?.(task);

        for (const siteTask of task.sites) {
          if (this.cancelled) {
            siteTask.status = "failed";
            siteTask.statusMsg = "用户取消";
            break;
          }

          await searchSite(task, siteTask);
          updateTaskStatus(task);
          this.events.onTask?.(task);
        }

        updateTaskStatus(task);
        task.finishedAt = Date.now();
        this.events.onTask?.(task);
      });
    }

    await this.queue.onIdle();

    session.finishedAt = Date.now();
    session.status = this.cancelled ? "cancelled" : "completed";
    this.events.onSession?.(session);

    return session;
  }
}
