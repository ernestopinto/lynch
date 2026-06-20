import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { AppInfo, DatabaseHealth } from '../../../shared/contracts'

export const useAppStore = defineStore('app', () => {
  const appInfo = ref<AppInfo | null>(null)
  const databaseHealth = ref<DatabaseHealth>({
    ok: false,
    message: 'SQLite: checking…'
  })

  const appName = computed<string>(() => appInfo.value?.name ?? 'Lynch')
  const versionLabel = computed<string>(() => {
    return appInfo.value ? `v${appInfo.value.version}` : 'Loading version…'
  })

  async function initialize(): Promise<void> {
    const [infoResult, healthResult] = await Promise.allSettled([
      window.storyApi.getAppInfo(),
      window.storyApi.databaseHealthCheck()
    ])

    if (infoResult.status === 'fulfilled') {
      appInfo.value = infoResult.value
    }

    databaseHealth.value = healthResult.status === 'fulfilled'
      ? healthResult.value
      : { ok: false, message: 'SQLite health check failed' }
  }

  return { appInfo, appName, databaseHealth, versionLabel, initialize }
})
