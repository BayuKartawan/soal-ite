import { ref, computed, nextTick, type Directive } from 'vue'

export const resizeElement = (el: HTMLElement | null) => {
  if (!el) return
  el.style.height = 'auto'
  const scrollH = el.scrollHeight
  if (scrollH > 0) {
    el.style.height = `${scrollH + 4}px`
  }
}

// Directive for auto-resizing textarea
export const vAutoresize: Directive = {
  mounted: (el: HTMLElement) => {
    el.style.overflowY = 'hidden'
    el.style.boxSizing = 'border-box'
    const resize = () => resizeElement(el)
    el.addEventListener('input', resize)
    window.addEventListener('resize', resize)
    requestAnimationFrame(resize)
    setTimeout(resize, 40)
    setTimeout(resize, 200)
  },
  updated: (el: HTMLElement) => {
    requestAnimationFrame(() => resizeElement(el))
  }
}

export function useTypography() {
  // Font switching state (Default: non-arab / regular font)
  const selectedFont = ref<'regular' | 'arabic'>(
    (localStorage.getItem('soal_manual_font') as 'regular' | 'arabic') || 'regular'
  )

  // Font size state (Default: 15px, range: 12px - 26px)
  const fontSize = ref<number>(
    parseInt(localStorage.getItem('soal_manual_font_size') || '15', 10)
  )

  const triggerResizeAll = async () => {
    await nextTick()
    if (document.fonts) {
      try {
        await document.fonts.ready
      } catch {
        // ignore
      }
    }
    const runResize = () => {
      const textareas = document.querySelectorAll<HTMLTextAreaElement>('textarea.auto-expand')
      textareas.forEach(el => resizeElement(el))
    }
    requestAnimationFrame(runResize)
    setTimeout(runResize, 50)
    setTimeout(runResize, 250)
  }

  const setFontSize = (size: number): void => {
    fontSize.value = Math.min(Math.max(size, 12), 26)
    localStorage.setItem('soal_manual_font_size', fontSize.value.toString())
    triggerResizeAll()
  }

  const increaseFontSize = (): void => {
    setFontSize(fontSize.value + 1)
  }

  const decreaseFontSize = (): void => {
    setFontSize(fontSize.value - 1)
  }

  const resetFontSize = (): void => {
    setFontSize(15)
  }

  const setFont = (font: 'regular' | 'arabic', onSet?: (font: 'regular' | 'arabic') => void): void => {
    selectedFont.value = font
    localStorage.setItem('soal_manual_font', font)
    if (onSet) onSet(font)
    triggerResizeAll()
  }

  const toggleFont = (onToggle?: (font: 'regular' | 'arabic') => void): void => {
    selectedFont.value = selectedFont.value === 'regular' ? 'arabic' : 'regular'
    localStorage.setItem('soal_manual_font', selectedFont.value)
    if (onToggle) onToggle(selectedFont.value)
    triggerResizeAll()
  }

  const inputFontClass = computed<string>(() => {
    return selectedFont.value === 'arabic' ? 'font-arabic-ui' : 'font-sans'
  })

  const inputFontStyle = computed(() => {
    return {
      fontSize: `${fontSize.value}px`,
      lineHeight: selectedFont.value === 'arabic' ? '1.9' : '1.6'
    }
  })

  return {
    selectedFont,
    fontSize,
    inputFontClass,
    inputFontStyle,
    setFontSize,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
    setFont,
    toggleFont,
    vAutoresize,
    triggerResizeAll,
    resizeElement
  }
}
