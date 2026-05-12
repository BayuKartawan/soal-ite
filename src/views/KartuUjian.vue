<script setup>
import { ref } from 'vue'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import { Download, Upload, Printer, FileArchive, User, CheckCircle2, Image as ImageIcon } from 'lucide-vue-next'
import { useAuth } from '../auth'
import { useCommonData } from '../composables/useCommonData'
import SearchableSelect from '../components/SearchableSelect.vue'

const { toast } = useAuth()
const { getAcademicYear, examTypes } = useCommonData()

const students = ref([])
const photos = ref({}) // key: NISN, value: objectURL

// Konfigurasi Web
const schoolName = ref('MI NW PENYENGGIR')
const examName = ref(examTypes[0]) // default pertama dari useCommonData
const examYear = ref(getAcademicYear()) // otomatis tahun pelajaran dari composables
const kamadName = ref('ABDUL HALIM, S.Pd.I.')
const printPlace = ref('LOMBOK TIMUR')

// Date formatted to YYYY-MM-DD for input type="date"
const today = new Date()
const defaultDate = today.toISOString().split('T')[0]
const printDate = ref(defaultDate)

const kamadSignature = ref(null)

const isProcessing = ref(false)
const dragActive = ref(false)
const zipDragActive = ref(false)

const formatDate = (dateString) => {
    if (!dateString) return ''
    const [year, month, day] = dateString.split('-')
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
    return `${parseInt(day)} ${months[parseInt(month) - 1]} ${year}`
}

const downloadTemplate = () => {
    const ws_data = [
        ['NOMOR PESERTA', 'NISN', 'NAMA', 'TGL LAHIR'],
        ['01-001-001-8', '1234567890', 'Ahmad Budi Santoso', '15-08-2010'],
        ['01-001-002-7', '1234567891', 'Siti Aminah', '20-12-2010']
    ]
    const ws = XLSX.utils.aoa_to_sheet(ws_data)

    ws['!cols'] = [
        { wch: 18 },
        { wch: 15 },
        { wch: 30 },
        { wch: 15 }
    ]

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Data Peserta')
    XLSX.writeFile(wb, 'Template_Kartu_Ujian.xlsx')
}

const processExcel = (file) => {
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
        try {
            const data = new Uint8Array(event.target.result)
            const workbook = XLSX.read(data, { type: 'array' })
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
            const jsonData = XLSX.utils.sheet_to_json(firstSheet)

            students.value = jsonData.map(row => ({
                noPeserta: String(row['NOMOR PESERTA'] || row.NOMOR_PESERTA || ''),
                nisn: String(row.NISN || ''),
                nama: row.NAMA || '-',
                tglLahir: row['TGL LAHIR'] || row.TGL_LAHIR || '-'
            })).filter(s => s.nisn)

            toast.show = true
            toast.type = 'success'
            toast.message = `Berhasil memuat ${students.value.length} data siswa`
        } catch (err) {
            toast.show = true
            toast.type = 'error'
            toast.message = 'Gagal memproses file Excel'
            console.error(err)
        }
    }
    reader.readAsArrayBuffer(file)
}

const handleExcelUpload = (e) => {
    processExcel(e.target.files[0])
}

const handleExcelDrop = (e) => {
    dragActive.value = false
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        processExcel(e.dataTransfer.files[0])
    }
}

const processZip = async (file) => {
    if (!file) return

    isProcessing.value = true
    try {
        const zip = new JSZip()
        const contents = await zip.loadAsync(file)

        let count = 0
        for (const [filename, fileData] of Object.entries(contents.files)) {
            if (fileData.dir) continue

            const isImage = filename.match(/\.(jpg|jpeg|png)$/i)
            if (isImage) {
                let namePart = filename.split('/').pop().split('.')[0]

                const blob = await fileData.async('blob')
                photos.value[namePart] = URL.createObjectURL(blob)
                count++
            }
        }

        toast.show = true
        toast.type = 'success'
        toast.message = `Berhasil memuat ${count} foto`
    } catch (err) {
        toast.show = true
        toast.type = 'error'
        toast.message = 'Gagal memproses file ZIP'
        console.error(err)
    } finally {
        isProcessing.value = false
    }
}

const handleZipUpload = (e) => {
    processZip(e.target.files[0])
}

const handleZipDrop = (e) => {
    zipDragActive.value = false
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        processZip(e.dataTransfer.files[0])
    }
}

const handleSignatureUpload = (e) => {
    const file = e.target.files[0]
    if (file) {
        kamadSignature.value = URL.createObjectURL(file)
    }
}

const printCards = () => {
    window.print()
}
</script>

<template>
    <div class="space-y-6 pb-20">
        <!-- Header Controls (Hidden during print) -->
        <div class="print:hidden space-y-6">

            <div
                class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-white/10">
                <div>
                    <h2 class="text-2xl font-bold text-slate-800 dark:text-white">Cetak Kartu Ujian</h2>
                    <p class="text-slate-500 dark:text-gray-400">Buat kartu peserta secara massal dengan format
                        sederhana dan rapi.</p>
                </div>

                <button @click="downloadTemplate"
                    class="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-all shadow-sm">
                    <Download :size="18" />
                    <span>Template Excel</span>
                </button>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <!-- Configuration Area -->
                <div class=" p-6 rounded-2xl border border-slate-200 dark:border-white/10">
                    <h3
                        class="text-lg font-bold mb-4 text-slate-800 dark:text-white border-b border-slate-200 dark:border-white/10 pb-2">
                        Konfigurasi Kartu</h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="space-y-1">
                            <label class="block text-sm font-medium text-slate-700 dark:text-gray-300">Nama
                                Madrasah</label>
                            <input v-model="schoolName" type="text"
                                class="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 focus:ring-2 focus:ring-slate-500 outline-none" />
                        </div>
                        <div class="space-y-1 relative">
                            <label class="block text-sm font-medium text-slate-700 dark:text-gray-300">Nama
                                Ujian</label>
                            <SearchableSelect v-model="examName" :options="examTypes" placeholder="Pilih Ujian"
                                class="w-full !rounded-lg !py-[0.45rem]" />
                        </div>
                        <!-- Tahun Pelajaran is automatically fetched and rendered, no input needed -->
                        <div class="space-y-1">
                            <label class="block text-sm font-medium text-slate-700 dark:text-gray-300">Nama Kepala
                                Madrasah</label>
                            <input v-model="kamadName" type="text"
                                class="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 focus:ring-2 focus:ring-slate-500 outline-none" />
                        </div>
                        <div class="space-y-1">
                            <label class="block text-sm font-medium text-slate-700 dark:text-gray-300">Tempat
                                Cetak</label>
                            <input v-model="printPlace" type="text"
                                class="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 focus:ring-2 focus:ring-slate-500 outline-none" />
                        </div>
                        <div class="space-y-1">
                            <label class="block text-sm font-medium text-slate-700 dark:text-gray-300">Tanggal
                                Cetak</label>
                            <input v-model="printDate" type="date"
                                class="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 focus:ring-2 focus:ring-slate-500 outline-none" />
                        </div>
                        <div class="space-y-1 md:col-span-2">
                            <label class="block text-sm font-medium text-slate-700 dark:text-gray-300 mb-1">Tanda Tangan
                                Kamad (JPG/PNG Bg Putih)</label>
                            <div class="flex items-center gap-4">
                                <label
                                    class="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-white/10 rounded-lg cursor-pointer transition-colors text-slate-700 dark:text-slate-300">
                                    <ImageIcon :size="18" /> Pilih Gambar TTD
                                    <input type="file" accept="image/png, image/jpeg" class="hidden"
                                        @change="handleSignatureUpload" />
                                </label>
                                <div v-if="kamadSignature"
                                    class="w-16 h-8 bg-white border border-slate-200 rounded flex flex-col justify-center items-center overflow-hidden">
                                    <img :src="kamadSignature" class="h-full object-contain" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Upload & Action Area -->
                <div class="flex flex-col gap-6">
                    <div class="grid grid-cols-2 gap-4 flex-1">
                        <!-- Excel Upload -->
                        <div class=" rounded-2xl border-2 border-dashed p-4 flex flex-col items-center justify-center text-center transition-all bg-slate-50 dark:bg-white/5"
                            :class="[
                                dragActive ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10' : 'border-slate-300 dark:border-white/20 hover:border-indigo-400',
                                students.length > 0 ? 'border-indigo-500' : ''
                            ]" @dragenter.prevent="dragActive = true" @dragleave.prevent="dragActive = false" @dragover.prevent
                            @drop.prevent="handleExcelDrop">
                            <CheckCircle2 v-if="students.length > 0" class="mb-2 text-indigo-500" :size="32" />
                            <Upload v-else class="mb-2 text-indigo-400" :size="32" />
                            <p class="text-sm font-bold text-slate-700 dark:text-gray-300 mb-1">
                                {{ students.length > 0 ? students.length + ' Data Dimuat' : 'Upload Excel' }}
                            </p>
                            <label
                                class="mt-2 px-4 py-1.5 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold rounded-lg cursor-pointer transition-all">
                                Pilih File
                                <input type="file" accept=".xlsx,.xls" class="hidden" @change="handleExcelUpload" />
                            </label>
                        </div>

                        <!-- ZIP Upload -->
                        <div class=" rounded-2xl border-2 border-dashed p-4 flex flex-col items-center justify-center text-center transition-all bg-slate-50 dark:bg-white/5"
                            :class="[
                                zipDragActive ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/10' : 'border-slate-300 dark:border-white/20 hover:border-sky-400',
                                Object.keys(photos).length > 0 ? 'border-sky-500' : ''
                            ]" @dragenter.prevent="zipDragActive = true" @dragleave.prevent="zipDragActive = false" @dragover.prevent
                            @drop.prevent="handleZipDrop">
                            <CheckCircle2 v-if="Object.keys(photos).length > 0" class="mb-2 text-sky-500" :size="32" />
                            <FileArchive v-else class="mb-2 text-sky-400" :size="32" />
                            <p class="text-sm font-bold text-slate-700 dark:text-gray-300 mb-1">
                                {{ Object.keys(photos).length > 0 ? Object.keys(photos).length + ' Foto Dimuat' :
                                'Upload ZIP (Foto)' }}
                            </p>
                            <label
                                class="mt-2 px-4 py-1.5 bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold rounded-lg cursor-pointer transition-all"
                                :class="isProcessing ? 'opacity-50 cursor-wait' : ''">
                                {{ isProcessing ? 'Memproses...' : 'Pilih File' }}
                                <input type="file" accept=".zip" class="hidden" @change="handleZipUpload"
                                    :disabled="isProcessing" />
                            </label>
                        </div>
                    </div>

                    <button @click="printCards" :disabled="students.length === 0"
                        class="w-full py-4 text-white text-lg font-bold rounded-2xl transition-all shadow-sm active:scale-95 flex items-center justify-center gap-3"
                        :class="students.length > 0 ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-300 dark:bg-slate-700 cursor-not-allowed'">
                        <Printer :size="20" /> Cetak Kartu
                    </button>
                </div>
            </div>
        </div>

        <!-- Divider -->
        <div class="print:hidden border-t border-slate-200 dark:border-white/10 my-4 flex justify-center">
            <span class="bg-slate-50 dark:bg-slate-950 px-4 text-slate-400 text-sm font-medium -mt-2.5">Pratinjau Kertas
                A4 (Akan dicetak hitam putih sesuai outline)</span>
        </div>

        <!-- Empty State -->
        <div v-if="students.length === 0"
            class="print:hidden py-16 flex flex-col items-center justify-center text-slate-400 gap-3 border-2 border-dashed border-slate-200 rounded-2xl">
            <User :size="48" class="opacity-50" />
            <p class="text-sm font-medium">Data Excel belum diunggah</p>
        </div>

        <!-- CARDS RENDER AREA -->
        <!-- Wrapped in F4 Canvas Preview -->
        <div v-show="students.length > 0"
            class="w-full overflow-x-auto bg-slate-100 dark:bg-transparent rounded-xl custom-scrollbar flex justify-center pb-8 print:p-0">

            <div class="bg-white mx-auto shadow-sm print:shadow-none box-content print:p-0"
                style="width: 215mm; min-height: 330mm; padding: 5mm; font-family: Arial, sans-serif;">
                <!-- Grid is explicit: 2 columns -->
                <div
                    class="grid grid-cols-2 gap-x-[5mm] gap-y-[5mm] print:grid-cols-2 print:gap-x-[5mm] print:gap-y-[5mm]">

                    <div v-for="(student, index) in students" :key="index"
                        class="card-wrapper bg-white border-[1.5px] border-black text-black w-full relative print:break-inside-avoid shadow-sm print:shadow-none flex flex-col justify-between"
                        style="min-height: 240px; box-sizing: border-box;">
                        <!-- Header -->
                        <div
                            class="border-b-[1.5px] border-black text-center py-1 flex items-center justify-between mb-1 px-3">
                            <img src="/logoMadrasah.webp" class="w-[45px] h-[45px] object-contain shrink-0" />
                            <div class="flex-1 flex flex-col items-center justify-center ">
                                <h1 class="uppercase font-bold text-xs leading-none">KARTU PESERTA {{ examName }}</h1>
                                <h3 class="uppercase font-bold text-xs leading-none">{{ schoolName }}</h3>
                                <h2 class="uppercase font-bold text-xs leading-none">TAHUN PELAJARAN {{ examYear }}</h2>
                            </div>
                            <img src="/logoMadrasah.webp" class="w-[45px] h-[45px] object-contain shrink-0" />
                        </div>

                        <!-- Body -->
                        <div class="px-4 pb-2 pt-1 flex flex-col flex-1 h-full relative">

                            <table class="w-full text-xs leading-snug mb-2">
                                <tbody>
                                    <tr>
                                        <td class="w-[35%] py-0.5 align-top">Nama Peserta</td>
                                        <td class="w-[2%] py-0.5 align-top">:</td>
                                        <td class="py-0.5 font-bold uppercase"
                                            style="max-height: 2.5rem; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: normal;">
                                            {{ student.nama }}</td>
                                    </tr>
                                    <tr>
                                        <td class="py-0.5 align-top">Tanggal Lahir</td>
                                        <td class="py-0.5 align-top">:</td>
                                        <td class="py-0.5 font-bold">{{ student.tglLahir }}</td>
                                    </tr>
                                    <tr>
                                        <td class="py-0.5 align-top">NISN</td>
                                        <td class="py-0.5 align-top">:</td>
                                        <td class="py-0.5 font-bold">{{ student.nisn }}</td>
                                    </tr>
                                    <tr>
                                        <td class="py-0.5 align-top">Nomor Peserta</td>
                                        <td class="py-0.5 align-top">:</td>
                                        <td class="py-0.5 font-bold uppercase">{{ student.noPeserta }}</td>
                                    </tr>
                                    <tr>
                                        <td class="py-0.5 align-top">Madrasah</td>
                                        <td class="py-0.5 align-top">:</td>
                                        <td class="py-0.5 font-bold uppercase line-clamp-1">{{ schoolName }}</td>
                                    </tr>
                                </tbody>
                            </table>

                            <!-- Bottom Area: Photo & Signature -->
                            <div class="mt-auto pt-2 w-full flex justify-between items-end">

                                <!-- Left side: Photo -->
                                <div class="border border-black flex items-center justify-center bg-gray-50 overflow-hidden text-[10px] text-center text-gray-400 shrink-0"
                                    style="width: 3cm; height: 4cm;">
                                    <img v-if="photos[student.nisn]" :src="photos[student.nisn]"
                                        class="w-full h-full object-cover grayscale print:grayscale-0" />
                                    <span v-else>Pas Foto<br>3x4</span>
                                </div>

                                <!-- Right side: Signature -->
                                <div class="w-52 text-left text-xs relative flex flex-col">
                                    <p class="uppercase">{{ printPlace }}, {{ formatDate(printDate) }}</p>
                                    <p>Kepala Madrasah,</p>

                                    <div class="relative h-[70px] w-full flex items-center">
                                        <div v-if="kamadSignature"
                                            class="absolute left-0 top-[-10px] w-[140px] h-[90px] flex items-center justify-start z-0 opacity-100 mix-blend-multiply">
                                            <img :src="kamadSignature"
                                                class="max-w-full max-h-full object-contain mix-blend-multiply" />
                                        </div>
                                    </div>

                                    <p class="font-bold relative z-10 mt-auto">{{ kamadName }}</p>
                                </div>

                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
    height: 8px;
}

.custom-scrollbar::-webkit-scrollbar-track {
    background: transparent;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
    background: rgba(148, 163, 184, 0.5);
    border-radius: 10px;
}

@media print {
    @page {
        margin: 0;
        size: 215mm 330mm;
    }

    body {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
        background-color: transparent !important;
    }

    .print\:break-inside-avoid {
        page-break-inside: avoid;
        break-inside: avoid;
    }

    /* Force table formatting to be robust on print */
    table {
        border-collapse: collapse;
    }

    td {
        color: black;
    }

    /* Reset layout constraints from the A4 canvas wrapper */
    .box-content {
        box-sizing: content-box !important;
    }
}
</style>
