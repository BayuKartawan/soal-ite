<script setup lang="ts">
import { ref } from 'vue'
import { Camera, Image as ImageIcon, Trash2, Sparkles, Loader2 } from 'lucide-vue-next'

interface Props {
  imagePreviews: string[]
  selectedFiles: File[]
  activePreviewIndex: number
  loading: boolean
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'filesSelected', files: File[]): void
  (e: 'removeFile', index: number): void
  (e: 'resetFiles'): void
  (e: 'update:activePreviewIndex', index: number): void
  (e: 'analyze'): void
}>()

const cameraInputRef = ref<HTMLInputElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)

const triggerCamera = (): void => {
  if (cameraInputRef.value) {
    cameraInputRef.value.value = ''
    cameraInputRef.value.click()
  }
}

const triggerGallery = (): void => {
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
    fileInputRef.value.click()
  }
}

const handleCameraChange = (event: Event): void => {
  const target = event.target as HTMLInputElement
  const files = Array.from(target.files || [])
  if (files.length > 0) {
    emit('filesSelected', files)
  }
}

const handleGalleryChange = (event: Event): void => {
  const target = event.target as HTMLInputElement
  const files = Array.from(target.files || [])
  if (files.length > 0) {
    emit('filesSelected', files)
  }
}
</script>

<template>
  <div class="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs space-y-4">
    <!-- Header Upload -->
    <div class="flex items-center justify-between gap-2">
      <div>
        <label class="text-xs font-bold text-slate-800 dark:text-gray-200 uppercase tracking-wider block">
          Foto Lembar Jawaban (LJK)
        </label>
        <p class="text-[11px] text-slate-500 dark:text-gray-400 mt-0.5">
          Pilih atau ambil foto lembar jawaban siswa (maks. 5 lembar)
        </p>
      </div>

      <button
        v-if="selectedFiles.length > 0"
        type="button"
        @click="emit('resetFiles')"
        class="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer shrink-0"
        title="Hapus semua foto"
      >
        <Trash2 :size="13" />
        <span class="hidden sm:inline">Hapus Semua</span>
        <span class="inline sm:hidden">Hapus</span>
      </button>
    </div>

    <!-- Hidden Inputs for Camera and Gallery -->
    <input
      ref="cameraInputRef"
      type="file"
      accept="image/*"
      capture="environment"
      @change="handleCameraChange"
      class="hidden"
    />
    <input
      ref="fileInputRef"
      type="file"
      accept="image/*"
      multiple
      @change="handleGalleryChange"
      class="hidden"
    />

    <!-- Empty State: Two Distinct Options (Camera vs Gallery) -->
    <div v-if="imagePreviews.length === 0" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
      <!-- Opsi 1: Foto Langsung Lewat Kamera -->
      <button
        type="button"
        @click="triggerCamera"
        class="flex items-center sm:flex-col sm:justify-center gap-3 p-3.5 sm:p-5 rounded-2xl border-2 border-dashed border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10 hover:border-emerald-500 transition-all text-left sm:text-center group cursor-pointer shadow-2xs active:scale-[0.98]"
      >
        <div class="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
          <Camera :size="22" />
        </div>
        <div class="min-w-0 flex-1">
          <h4 class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1 sm:justify-center">
            <span>Foto Langsung (Kamera)</span>
          </h4>
          <p class="text-[11px] text-slate-500 dark:text-gray-400 mt-0.5 leading-snug">
            Buka kamera HP untuk potret lembar jawaban siswa
          </p>
        </div>
      </button>

      <!-- Opsi 2: Ambil dari Galeri / File -->
      <button
        type="button"
        @click="triggerGallery"
        class="flex items-center sm:flex-col sm:justify-center gap-3 p-3.5 sm:p-5 rounded-2xl border-2 border-dashed border-indigo-400/40 dark:border-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-500/5 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 hover:border-indigo-500 transition-all text-left sm:text-center group cursor-pointer shadow-2xs active:scale-[0.98]"
      >
        <div class="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
          <ImageIcon :size="22" />
        </div>
        <div class="min-w-0 flex-1">
          <h4 class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1 sm:justify-center">
            <span>Ambil dari Galeri / File</span>
          </h4>
          <p class="text-[11px] text-slate-500 dark:text-gray-400 mt-0.5 leading-snug">
            Pilih satu atau beberapa foto dari memori perangkat
          </p>
        </div>
      </button>
    </div>

    <!-- Previews when files are selected -->
    <div v-else class="space-y-3 sm:space-y-4">
      <!-- Thumbnail Strip with clean hidden scrollbar -->
      <div class="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <div
          v-for="(img, idx) in imagePreviews"
          :key="idx"
          @click="emit('update:activePreviewIndex', idx)"
          class="relative shrink-0 w-20 h-24 sm:w-24 sm:h-28 rounded-xl sm:rounded-2xl overflow-hidden border-2 cursor-pointer transition-all group"
          :class="activePreviewIndex === idx ? 'border-emerald-500 shadow-md ring-2 ring-emerald-500/30' : 'border-slate-200 dark:border-white/10 hover:border-slate-400'"
        >
          <img :src="img" class="w-full h-full object-cover" />
          <div class="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors"></div>
          <span class="absolute bottom-1 left-1 bg-black/70 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">
            LJK {{ idx + 1 }}
          </span>
          <button
            type="button"
            @click.stop="emit('removeFile', idx)"
            class="absolute top-1 right-1 p-1 bg-rose-500 text-white rounded-md opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            title="Hapus gambar ini"
          >
            <Trash2 :size="11" />
          </button>
        </div>

        <!-- Add more buttons if less than 5 -->
        <template v-if="imagePreviews.length < 5">
          <button
            type="button"
            @click="triggerCamera"
            class="relative shrink-0 w-18 h-24 sm:w-22 sm:h-28 rounded-xl sm:rounded-2xl border-2 border-dashed border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all text-emerald-600 dark:text-emerald-400"
            title="Ambil foto lagi dengan kamera"
          >
            <Camera :size="18" />
            <span class="text-[10px] font-bold">+ Kamera</span>
          </button>

          <button
            type="button"
            @click="triggerGallery"
            class="relative shrink-0 w-18 h-24 sm:w-22 sm:h-28 rounded-xl sm:rounded-2xl border-2 border-dashed border-indigo-300 dark:border-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-500/5 hover:bg-indigo-50 hover:border-indigo-500 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all text-indigo-600 dark:text-indigo-400"
            title="Tambah dari galeri / file"
          >
            <ImageIcon :size="18" />
            <span class="text-[10px] font-bold">+ Galeri</span>
          </button>
        </template>
      </div>

      <!-- Active Preview Frame -->
      <div class="relative rounded-xl sm:rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-black/5 dark:bg-black/20 max-h-60 sm:max-h-80 flex items-center justify-center p-2">
        <img
          :src="imagePreviews[activePreviewIndex]"
          class="max-h-56 sm:max-h-76 object-contain rounded-lg sm:rounded-xl shadow-xs"
        />
        <div class="absolute top-2.5 left-2.5 bg-black/70 backdrop-blur-md text-white text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-lg">
          Lembar Jawaban {{ activePreviewIndex + 1 }} dari {{ imagePreviews.length }}
        </div>
      </div>
    </div>

    <!-- Action Button: Start Analysis -->
    <button
      type="button"
      @click="emit('analyze')"
      :disabled="loading || selectedFiles.length === 0"
      class="w-full bg-linear-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 disabled:opacity-50 text-white py-3 sm:py-3.5 px-4 sm:px-6 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 sm:gap-3 transition-all shadow-md shadow-emerald-500/20 active:scale-[0.98] cursor-pointer"
    >
      <Loader2 v-if="loading" class="animate-spin" :size="18" />
      <Sparkles v-else :size="18" />
      <span>
        {{ loading ? 'Sedang Memproses Lembar Jawaban...' : `Analisis & Koreksi ${selectedFiles.length > 0 ? selectedFiles.length + ' Lembar Jawaban' : ''}` }}
      </span>
    </button>
  </div>
</template>
