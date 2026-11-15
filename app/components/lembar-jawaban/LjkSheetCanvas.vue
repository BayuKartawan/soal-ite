<script setup lang="ts">
import QrcodeVue from 'qrcode.vue'
import type { SheetConfig, CustomKop } from './types'

defineProps<{
  config: SheetConfig
  customKop: CustomKop
  displayExamName: string
  qrDataText: string
  activeSubject: string
  activeGrade: string
  activeExamDate?: string
  paperSizeClass: string
  isScaled: boolean
  canvasElementStyle: Record<string, string | number>
  mcLayout: number[][]
  isianLayout: number[][]
  options: string[]
}>()
</script>

<template>
  <div
    id="f4-canvas"
    :class="[paperSizeClass, isScaled ? 'origin-top-left' : '']"
    class="bg-white rounded-3xl text-black p-[8mm] lg:p-[10mm] shadow-lg print:shadow-none shrink-0 transition-all border border-slate-200/80 print:border-none"
    :style="canvasElementStyle"
  >
    <!-- Kop Surat -->
    <div class="border-b-[3px] border-black pb-3 mb-4 flex items-center gap-4">
      <div class="w-20 h-20 flex items-center justify-center bg-white shrink-0">
        <img
          :src="customKop.logo || '/logoMadrasah.webp'"
          alt="Logo Madrasah"
          class="max-w-full max-h-full object-contain"
        />
      </div>

      <div class="flex-1 text-center px-2">
        <h2 class="text-lg font-bold uppercase leading-tight">{{ customKop.name }}</h2>
        <p class="text-[9px] font-medium leading-tight mt-0.5">
          NSM: {{ customKop.nsm }} | NPSN: {{ customKop.npsn }} | Akreditasi: {{ customKop.akreditasi }}
        </p>
        <p v-if="customKop.address" class="text-[8px] font-medium leading-tight opacity-80">
          {{ customKop.address }}
        </p>
        <div class="mt-1 text-base font-bold border-t-2 border-black pt-1 uppercase">
          {{ displayExamName }}
        </div>
      </div>

      <div class="w-20 h-20 flex items-center justify-center bg-white shrink-0">
        <qrcode-vue :value="qrDataText" :size="72" level="M" render-as="svg" />
      </div>
    </div>

    <!-- Student & Exam Information Header -->
    <div class="grid grid-cols-2 gap-x-10 gap-y-1 mb-4">
      <div class="space-y-0.5">
        <div class="flex items-center gap-2">
          <span class="w-24 text-[11px] font-bold uppercase">Nama Lengkap</span>
          <span>:</span>
          <div class="flex-1 border-b border-black h-4"></div>
        </div>
        <div class="flex items-center gap-2">
          <span class="w-24 text-[11px] font-bold uppercase">No. Peserta</span>
          <span>:</span>
          <div class="flex-1 border-b border-black h-4"></div>
        </div>
        <div class="flex items-center gap-2">
          <span class="w-24 text-[11px] font-bold uppercase">Pelajaran</span>
          <span>:</span>
          <div class="flex-1 border-b border-black h-4 text-[11px] font-bold px-1 uppercase leading-tight">
            {{ activeSubject }}
          </div>
        </div>
      </div>
      <div class="space-y-0.5">
        <div class="flex items-center gap-2">
          <span class="w-24 text-[11px] font-bold uppercase">Kelas</span>
          <span>:</span>
          <div class="flex-1 border-b border-black h-4 text-[11px] font-bold px-1 uppercase leading-tight">
            {{ activeGrade ? 'Kelas ' + activeGrade : '' }}
          </div>
        </div>
        <div class="flex items-center gap-2">
          <span class="w-24 text-[11px] font-bold uppercase">Hari / Tanggal</span>
          <span>:</span>
          <div class="flex-1 border-b border-black h-4 text-[11px] font-bold px-1 uppercase leading-tight truncate">
            {{ activeExamDate || '' }}
          </div>
        </div>
        <div class="flex items-center gap-2">
          <span class="w-24 text-[11px] font-bold uppercase">Tanda Tangan</span>
          <span>:</span>
          <div class="flex-1 border-b border-black h-4"></div>
        </div>
      </div>
    </div>

    <!-- Section I: Pilihan Ganda -->
    <div v-if="config.mcCount > 0" class="mb-4">
      <div class="border-y-2 border-black py-1 mb-3">
        <div class="flex justify-between items-center">
          <h3 class="text-[11px] font-bold uppercase italic">I. Pilihan Ganda</h3>
          <div class="flex items-center gap-3">
            <span class="text-[9px] font-medium italic">
              *(Berikan tanda silang (X) pada kotak jawaban yang dianggap benar)
            </span>
            <div class="flex items-center gap-1.5">
              <span class="text-[8px] font-medium">Contoh:</span>
              <div class="w-4 h-4 border border-black relative overflow-hidden flex items-center justify-center">
                <svg class="w-full h-full" viewBox="0 0 16 16" preserveAspectRatio="none">
                  <line x1="0" y1="0" x2="16" y2="16" stroke="black" stroke-width="1.8" stroke-linecap="square" />
                  <line x1="16" y1="0" x2="0" y2="16" stroke="black" stroke-width="1.8" stroke-linecap="square" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div 
        class="grid gap-2.5 sm:gap-3"
        :style="{ gridTemplateColumns: `repeat(${mcLayout.length}, minmax(0, 1fr))` }"
      >
        <div v-for="(group, groupIdx) in mcLayout" :key="groupIdx" class="border border-black p-1 sm:p-1.5">
          <div v-for="n in group" :key="n" class="flex items-center gap-1 py-0.5">
            <span class="w-5 text-[10px] font-bold text-right shrink-0">{{ n }}.</span>
            <div class="flex gap-1 sm:gap-1.5">
              <div
                v-for="opt in options.slice(0, config.optionsPerQuestion)"
                :key="opt"
                class="w-4.5 h-4.5 sm:w-5 sm:h-5 border border-black flex items-center justify-center text-[10px] sm:text-[11px] font-bold uppercase shrink-0"
              >
                {{ opt }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Section II: Isian Singkat -->
    <div v-if="config.isianCount > 0" class="mb-4">
      <div class="border-y-2 border-black py-1 mb-3 flex justify-between items-center">
        <h3 class="text-[11px] font-bold uppercase italic">II. Isian Singkat</h3>
        <span class="text-[9px] font-medium italic">*(Jawablah dengan singkat dan tepat pada baris yang tersedia)</span>
      </div>
      <div class="grid" :class="config.isianCount > 5 ? 'grid-cols-2 gap-x-8' : 'grid-cols-1'">
        <div v-for="(group, gIdx) in isianLayout" :key="gIdx" class="space-y-1">
          <div v-for="n in group" :key="n" class="flex items-start gap-2">
            <div class="text-[11px] font-bold min-w-5 h-6 flex items-center">{{ n }}.</div>
            <div class="flex-1">
              <div class="w-full border-b border-black h-6"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Section III: Uraian -->
    <div v-if="config.showUraian" class="flex-1 flex flex-col mt-4 min-h-0">
      <div class="border-y-2 border-black py-1 mb-3 flex justify-between items-center shrink-0">
        <h3 class="text-[11px] font-bold uppercase italic">III. Uraian</h3>
        <span class="text-[9px] font-medium italic">*(Jawablah dengan jelas dan rinci pada baris yang tersedia)</span>
      </div>
      <div
        class="flex-1 border-t border-black mt-4 min-h-35"
        style="background-image: linear-gradient(transparent 27px, #000 27px); background-size: 100% 28px; -webkit-print-color-adjust: exact; print-color-adjust: exact;"
      ></div>
    </div>
  </div>
</template>

<style scoped>
.f4-page {
  /* F4 size: 215.9mm x 330mm */
  width: 215.9mm;
  min-height: 330mm;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  page: f4;
}

.a4-page {
  /* A4 size: 210mm x 297mm */
  width: 210mm;
  min-height: 297mm;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  page: a4;
}

/* Adjust layout for A4 - smaller spacing */
.a4-page .border-b-\[3px\] {
  padding-bottom: 8px !important;
  margin-bottom: 12px !important;
}

.a4-page .mb-4 {
  margin-bottom: 12px !important;
}

.a4-page .gap-y-3 {
  row-gap: 8px !important;
}

.a4-page .h-6 {
  height: 20px !important;
}

@media print {
  @page {
    margin: 0;
  }

  @page f4 {
    size: 215.9mm 330mm;
  }

  @page a4 {
    size: A4;
  }

  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  html,
  body {
    margin: 0 !important;
    padding: 0 !important;
    background: white !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  #f4-canvas {
    position: absolute !important;
    left: 0 !important;
    top: 0 !important;
    margin: 0 !important;
    padding: 8mm !important;
    box-shadow: none !important;
    border: none !important;
    transform: none !important;
    background: white !important;
    display: flex !important;
  }

  #f4-canvas.f4-page {
    width: 215.9mm !important;
    height: 330mm !important;
  }

  #f4-canvas.a4-page {
    width: 210mm !important;
    height: 297mm !important;
    padding: 6mm !important;
  }
}
</style>
