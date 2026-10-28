import { ref } from 'vue'

const isPageLoading = ref<boolean>(true)
const targetPath = ref<string>('')
const targetName = ref<string>('')

export function usePageLoading() {
  const startLoading = (toPath?: string, toName?: string): void => {
    if (toPath) targetPath.value = toPath
    if (toName) targetName.value = toName
    isPageLoading.value = true
  }

  const stopLoading = (): void => {
    isPageLoading.value = false
  }

  const setPageLoading = (val: boolean): void => {
    isPageLoading.value = val
  }

  return {
    isPageLoading,
    targetPath,
    targetName,
    startLoading,
    stopLoading,
    setPageLoading
  }
}

