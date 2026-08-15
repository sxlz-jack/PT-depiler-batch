<script setup lang="ts">
import { computed, ref, shallowRef } from "vue";
import { useMetadataStore } from "@/options/stores/metadata.ts";
import { useRuntimeStore } from "@/options/stores/runtime.ts";

import BatchSearchInput from "./components/BatchSearchInput.vue";
import BatchSearchProgress from "./components/BatchSearchProgress.vue";
import BatchSearchResult from "./components/BatchSearchResult.vue";
import { BatchSearchManager } from "./utils/batchSearch.ts";
import type { IBatchSearchSession, IBatchSearchTask, IBatchSearchSiteTask } from "./utils/types.ts";
import { downloadSearchResultPdf } from "./utils/pdf.ts";

const metadataStore = useMetadataStore();
const runtimeStore = useRuntimeStore();

const keywordText = ref("");
const searchPlanKey = ref("default");
const concurrency = ref(3);
const selectedSiteIds = ref<string[]>([]);

const session = shallowRef<IBatchSearchSession | null>(null);
const running = ref(false);
const siteOptions = ref<string[]>([]);

const normalizedKeywords = computed(() =>
  keywordText.value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean),
);

async function loadSolutionSites() {
  try {
    const solution = await metadataStore.getSearchSolution(searchPlanKey.value);

    siteOptions.value = Array.from(new Set((solution?.solutions ?? []).map((item: any) => String(item.siteId))));

    selectedSiteIds.value = [...siteOptions.value];
  } catch (error) {
    runtimeStore.showSnakebar(error instanceof Error ? error.message : String(error), { color: "error" });
  }
}

function cloneSiteTask(site: IBatchSearchSiteTask): IBatchSearchSiteTask {
  return {
    ...site,
    searchEntry: site.searchEntry,
    results: [...site.results],
  };
}

function cloneTask(task: IBatchSearchTask): IBatchSearchTask {
  return {
    ...task,
    sites: task.sites.map(cloneSiteTask),
    rawResults: [...task.rawResults],
  };
}

function updateSessionTask(nextTask: IBatchSearchTask) {
  const currentSession = session.value;

  if (!currentSession) {
    return;
  }

  const taskIndex = currentSession.tasks.findIndex((item) => item.id === nextTask.id);

  if (taskIndex === -1) {
    return;
  }

  const nextTasks = [...currentSession.tasks];

  nextTasks[taskIndex] = cloneTask(nextTask);

  session.value = {
    ...currentSession,
    tasks: nextTasks,
  };
}

async function startBatchSearch() {
  if (normalizedKeywords.value.length === 0) {
    return;
  }

  running.value = true;
  session.value = null;

  const manager = new BatchSearchManager({
    onSession(nextSession) {
      session.value = {
        ...nextSession,
        tasks: nextSession.tasks.map(cloneTask),
      };
    },

    onTask(task) {
      updateSessionTask(task);
    },
  });

  try {
    await manager.run(
      normalizedKeywords.value,
      searchPlanKey.value.trim(),
      selectedSiteIds.value as any,
      concurrency.value,
    );
  } catch (error) {
    runtimeStore.showSnakebar(error instanceof Error ? error.message : String(error), { color: "error" });
  } finally {
    running.value = false;
  }
}

async function exportAll() {
  if (!session.value) {
    return;
  }

  const tasks = session.value.tasks.filter((task) => task.rawResults.length > 0);

  for (const [index, task] of tasks.entries()) {
    runtimeStore.showSnakebar(`正在导出 ${index + 1} / ${tasks.length}：${task.keyword}`, { color: "info" });

    await downloadSearchResultPdf({
      title: task.keyword,
      searchPlanKey: session.value.searchPlanKey,
      results: task.rawResults,
    });

    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  runtimeStore.showSnakebar("全部 PDF 导出完成", { color: "success" });
}

async function cancel() {
  runtimeStore.showSnakebar("当前版本建议等待正在执行的站点请求结束", { color: "info" });
}
</script>

<template>
  <div>
    <div class="d-flex align-center mb-4">
      <h2 class="text-h5">批量搜索</h2>

      <v-spacer />

      <v-btn
        v-if="session"
        size="small"
        color="primary"
        variant="tonal"
        prepend-icon="mdi-file-multiple"
        @click="exportAll"
      >
        全部导出 PDF
      </v-btn>
    </div>

    <BatchSearchInput
      v-model="keywordText"
      v-model:search-plan-key="searchPlanKey"
      v-model:concurrency="concurrency"
      :running="running"
      @start="startBatchSearch"
    />

    <v-card class="mt-4">
      <v-card-title> 站点选择 </v-card-title>

      <v-card-text>
        <div class="d-flex ga-2 mb-3">
          <v-text-field v-model="searchPlanKey" label="搜索方案 ID" density="compact" hide-details />

          <v-btn
            color="primary"
            variant="tonal"
            :disabled="running || !searchPlanKey.trim()"
            @click="loadSolutionSites"
          >
            读取站点
          </v-btn>
        </div>

        <v-checkbox
          v-if="siteOptions.length"
          :model-value="selectedSiteIds.length === siteOptions.length"
          label="全选"
          hide-details
          density="compact"
          @update:model-value="selectedSiteIds = $event ? [...siteOptions] : []"
        />

        <v-row v-if="siteOptions.length" dense class="mt-2">
          <v-col v-for="siteId in siteOptions" :key="siteId" cols="12" sm="6" md="4">
            <v-checkbox v-model="selectedSiteIds" :label="siteId" :value="siteId" hide-details density="compact" />
          </v-col>
        </v-row>

        <div v-else class="text-medium-emphasis">先输入搜索方案 ID，然后点击“读取站点”。</div>
      </v-card-text>
    </v-card>

    <BatchSearchProgress v-if="session" :session="session" class="mt-4" />

    <div v-if="session" class="mt-4">
      <BatchSearchResult
        v-for="task in session.tasks"
        :key="task.id"
        :task="task"
        :search-plan-key="session.searchPlanKey"
      />
    </div>
  </div>
</template>
