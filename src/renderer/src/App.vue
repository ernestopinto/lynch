<script setup lang="ts">
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import WorkspaceView from './views/WorkspaceView.vue'
import { useAppStore } from './stores/app.store'

const appStore = useAppStore()
const { appName, databaseHealth, versionLabel } = storeToRefs(appStore)

onMounted(() => {
  void appStore.initialize()
})
</script>

<template>
  <div class="flex min-h-screen flex-col bg-slate-900 text-slate-100">
    <header class="flex items-center justify-between border-b border-slate-700 bg-slate-950 px-6 py-4 shadow-lg">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-white">{{ appName }}</h1>
        <p class="text-xs text-slate-400">Creative writing workspace · {{ versionLabel }}</p>
      </div>
      <span
        class="rounded-full border px-3 py-1 text-xs font-semibold"
        :class="databaseHealth.ok
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
          : 'border-rose-500/40 bg-rose-500/10 text-rose-300'"
      >
        {{ databaseHealth.message }}
      </span>
    </header>

    <WorkspaceView />
  </div>
</template>
