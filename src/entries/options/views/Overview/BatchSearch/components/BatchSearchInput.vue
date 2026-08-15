<script setup lang="ts">
import { ref } from "vue";

const props = defineProps<{
  modelValue: string;
  searchPlanKey: string;
  concurrency: number;
  running: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
  "update:searchPlanKey": [value: string];
  "update:concurrency": [value: number];
  start: [];
}>();

const keywordCount = () =>
  props.modelValue
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean).length;
</script>

<template>
  <v-card>
    <v-card-title>批量搜索电视剧</v-card-title>

    <v-card-text>
      <v-textarea
        :model-value="modelValue"
        label="电视剧名称"
        hint="每行一个电视剧名称；不自动去重"
        persistent-hint
        rows="10"
        auto-grow
        @update:model-value="emit('update:modelValue', $event)"
      />

      <v-row class="mt-4">
        <v-col cols="12" md="6">
          <v-text-field
            :model-value="searchPlanKey"
            label="搜索方案 ID"
            hint="例如 default；沿用 PT-Depiler 现有 Search Solution"
            persistent-hint
            @update:model-value="emit('update:searchPlanKey', $event)"
          />
        </v-col>

        <v-col cols="12" md="3">
          <v-select
            :model-value="concurrency"
            label="电视剧并发"
            :items="[1, 2, 3, 4, 5]"
            @update:model-value="emit('update:concurrency', Number($event))"
          />
        </v-col>

        <v-col cols="12" md="3" class="d-flex align-center">
          <div class="text-medium-emphasis">共 {{ keywordCount() }} 个任务</div>
        </v-col>
      </v-row>
    </v-card-text>

    <v-card-actions>
      <v-spacer />
      <v-btn
        color="primary"
        :disabled="running || keywordCount() === 0"
        :loading="running"
        prepend-icon="mdi-play"
        @click="emit('start')"
      >
        开始批量搜索
      </v-btn>
    </v-card-actions>
  </v-card>
</template>
