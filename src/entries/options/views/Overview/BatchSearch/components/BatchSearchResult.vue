<script setup lang="ts">
import { computed, ref } from "vue";
import type { DataTableHeader } from "vuetify";
import { formatSize } from "@/options/utils.ts";

import SiteName from "@/options/components/SiteName.vue";
import type { IBatchSearchFilter, IBatchSearchTask, TBatchSortKey } from "../utils/types.ts";
import { collectCategories, getDisplayResults } from "../utils/result.ts";
import { downloadSearchResultPdf } from "../utils/pdf.ts";

const props = defineProps<{
  task: IBatchSearchTask;
  searchPlanKey: string;
}>();

const sortBy = ref<TBatchSortKey>("original");
const selectedSiteIds = ref<string[]>([]);
const selectedCategories = ref<string[]>([]);

const headers: DataTableHeader[] = [
  {
    title: "站点",
    key: "site",
    sortable: false,
  },
  {
    title: "标题",
    key: "title",
    sortable: false,
    minWidth: "32rem",
  },
  {
    title: "分类",
    key: "category",
    sortable: false,
  },
  {
    title: "大小",
    key: "size",
    sortable: false,
    align: "end",
  },
  {
    title: "评论",
    key: "comments",
    sortable: false,
    align: "end",
  },
];

const siteIds = computed(() =>
  Array.from(new Set(props.task.rawResults.map((item: any) => String(item?.site ?? "")).filter(Boolean))),
);

const categories = computed(() => collectCategories(props.task.rawResults));

const filter = computed<IBatchSearchFilter>(() => ({
  siteIds: selectedSiteIds.value as any,
  categories: selectedCategories.value,
  sortBy: sortBy.value,
}));

const displayResults = computed(() => getDisplayResults(props.task.rawResults, filter.value));

function getRawItem(item: any) {
  return item?.raw ?? item;
}

function titleOf(item: any) {
  const raw = getRawItem(item);
  return String(raw?.title ?? "");
}

function subTitleOf(item: any) {
  const raw = getRawItem(item);

  return String(raw?.subTitle ?? raw?.subtitle ?? raw?.sub_title ?? "");
}

function categoryOf(item: any) {
  const raw = getRawItem(item);

  return String(raw?.category?.name ?? raw?.category ?? "");
}

function detailUrlOf(item: any) {
  const raw = getRawItem(item);

  return raw?.detailUrl || raw?.detail_url || raw?.url || raw?.href || raw?.link || "";
}

function sizeOf(item: any) {
  const raw = getRawItem(item);
  return formatSize(raw?.size);
}

function commentsOf(item: any) {
  const raw = getRawItem(item);
  return raw?.comments ?? "";
}

async function exportPdf() {
  await downloadSearchResultPdf({
    title: props.task.keyword,
    searchPlanKey: props.searchPlanKey,
    results: displayResults.value,
  });
}
</script>

<template>
  <v-card class="mb-4">
    <v-card-title class="d-flex align-center flex-wrap ga-2">
      <span>{{ task.keyword }}</span>

      <v-chip size="small"> {{ task.rawResults.length }} 条 </v-chip>

      <v-chip v-if="displayResults.length !== task.rawResults.length" size="small" variant="tonal">
        当前显示 {{ displayResults.length }} 条
      </v-chip>

      <v-spacer />

      <v-btn
        size="small"
        color="primary"
        variant="tonal"
        prepend-icon="mdi-file-pdf-box"
        :disabled="displayResults.length === 0"
        @click="exportPdf"
      >
        导出 PDF
      </v-btn>
    </v-card-title>

    <v-card-subtitle> 原始结果不会被修改；筛选和排序只影响当前显示和 PDF。 </v-card-subtitle>

    <v-card-text>
      <v-row dense>
        <v-col cols="12" md="4">
          <v-select
            v-model="selectedSiteIds"
            :items="siteIds"
            label="站点"
            multiple
            chips
            clearable
            density="compact"
            hide-details
          />
        </v-col>

        <v-col cols="12" md="4">
          <v-select
            v-model="selectedCategories"
            :items="categories"
            label="分类"
            multiple
            chips
            clearable
            density="compact"
            hide-details
          />
        </v-col>

        <v-col cols="12" md="4">
          <v-select
            v-model="sortBy"
            label="排序"
            density="compact"
            hide-details
            :items="[
              {
                title: '原始顺序',
                value: 'original',
              },
              {
                title: '站点',
                value: 'site',
              },
              {
                title: '标题',
                value: 'title',
              },
              {
                title: '大小',
                value: 'size',
              },
              {
                title: '评论',
                value: 'comments',
              },
            ]"
          />
        </v-col>
      </v-row>

      <v-data-table class="mt-3" :headers="headers" :items="displayResults" :items-per-page="50" density="compact">
        <template #item.site="{ item }">
          <SiteName :site-id="getRawItem(item).site" />
        </template>

        <template #item.title="{ item }">
          <a
            v-if="detailUrlOf(item)"
            :href="detailUrlOf(item)"
            target="_blank"
            rel="noreferrer"
            class="text-decoration-none"
          >
            <div>
              {{ titleOf(item) }}
            </div>

            <div v-if="subTitleOf(item)" class="text-medium-emphasis text-caption mt-1">
              {{ subTitleOf(item) }}
            </div>
          </a>

          <template v-else>
            <div>
              {{ titleOf(item) }}
            </div>

            <div v-if="subTitleOf(item)" class="text-medium-emphasis text-caption mt-1">
              {{ subTitleOf(item) }}
            </div>
          </template>
        </template>

        <template #item.category="{ item }">
          {{ categoryOf(item) }}
        </template>

        <template #item.size="{ item }">
          {{ sizeOf(item) }}
        </template>

        <template #item.comments="{ item }">
          {{ commentsOf(item) }}
        </template>

        <template #no-data>
          <div class="pa-6 text-center">没有符合当前筛选条件的结果</div>
        </template>
      </v-data-table>
    </v-card-text>
  </v-card>
</template>
