<script setup lang="ts">
import type { IBatchSearchSession } from "../utils/types.ts";

defineProps<{
  session: IBatchSearchSession;
}>();
</script>

<template>
  <v-card>
    <v-card-title class="d-flex align-center">
      <span>搜索进度</span>
      <v-spacer />
      <span class="text-body-2 text-medium-emphasis">
        {{ session.tasks.filter((x) => ["success", "partial", "failed"].includes(x.status)).length }}
        / {{ session.tasks.length }}
      </span>
    </v-card-title>

    <v-list density="compact">
      <v-list-item v-for="task in session.tasks" :key="task.id">
        <template #prepend>
          <v-icon v-if="task.status === 'success'" color="success" icon="mdi-check-circle" />
          <v-icon v-else-if="task.status === 'partial'" color="warning" icon="mdi-alert-circle" />
          <v-icon v-else-if="task.status === 'failed'" color="error" icon="mdi-close-circle" />
          <v-progress-circular v-else-if="task.status === 'searching'" indeterminate size="20" width="2" />
          <v-icon v-else icon="mdi-clock-outline" />
        </template>

        <v-list-item-title>{{ task.keyword }}</v-list-item-title>

        <v-list-item-subtitle>
          {{ task.sites.filter((x) => ["success", "noResults", "failed"].includes(x.status)).length }}
          / {{ task.sites.length }} 个站点完成 · {{ task.rawResults.length }} 条结果
        </v-list-item-subtitle>
      </v-list-item>
    </v-list>
  </v-card>
</template>
