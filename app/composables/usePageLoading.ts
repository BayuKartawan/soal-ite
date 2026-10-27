import { ref } from 'vue'

const isPageLoading = ref<boolean>(false)

export function usePageLoading() {
  const startLoading = (): void => {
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
    startLoading,
    stopLoading,
    setPageLoading
  }
}
