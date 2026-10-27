import { ref, computed } from 'vue'

export type NotificationType = 'success' | 'error' | 'warning' | 'info'

export interface NotificationState {
  show: boolean
  message: string
  type: NotificationType
}

const isVisible = ref<boolean>(false)
const currentMessage = ref<string>('')
const currentType = ref<NotificationType>('success')
let activeTimeout: ReturnType<typeof setTimeout> | null = null

function triggerNotification(msg: string, notifType: NotificationType = 'success', duration: number = 3000): void {
  if (activeTimeout) {
    clearTimeout(activeTimeout)
    activeTimeout = null
  }

  currentMessage.value = msg
  currentType.value = notifType
  isVisible.value = true

  if (duration > 0) {
    activeTimeout = setTimeout(() => {
      isVisible.value = false
      activeTimeout = null
    }, duration)
  }
}

function dismissNotification(): void {
  if (activeTimeout) {
    clearTimeout(activeTimeout)
    activeTimeout = null
  }
  isVisible.value = false
}

export function useNotification() {
  const notify = (msg: string, notifType: NotificationType = 'success', duration: number = 3000): void => {
    triggerNotification(msg, notifType, duration)
  }

  notify.success = (msg: string, duration?: number) => triggerNotification(msg, 'success', duration)
  notify.error = (msg: string, duration?: number) => triggerNotification(msg, 'error', duration)
  notify.warning = (msg: string, duration?: number) => triggerNotification(msg, 'warning', duration)
  notify.info = (msg: string, duration?: number) => triggerNotification(msg, 'info', duration)

  // showToast is an alias for seamless backward compatibility
  const showToast = (msg: string, notifType: NotificationType = 'success', duration: number = 3000): void => {
    triggerNotification(msg, notifType, duration)
  }

  const notification = computed<NotificationState>(() => ({
    show: isVisible.value,
    message: currentMessage.value,
    type: currentType.value
  }))

  return {
    isVisible,
    message: currentMessage,
    type: currentType,
    notification,
    notify,
    showToast,
    close: dismissNotification,
    dismiss: dismissNotification
  }
}
