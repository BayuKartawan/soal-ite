import { ref, computed } from 'vue'

export function useCommonData() {
    const getAcademicYear = () => {
        const currentYear = new Date().getFullYear()
        const currentMonth = new Date().getMonth() + 1
        const startYear = currentMonth >= 7 ? currentYear : currentYear - 1
        return `${startYear}/${startYear + 1}`
    }

    const curricula = [
        'Kurikulum Merdeka'
    ]

    const subjects = [
        "Al-Qur'an Hadist",
        "Akidah Akhlak",
        "Fikih",
        "Sejarah Kebudayaan Islam (SKI)",
        "Bahasa Arab",
        "Pendidikan Pancasila",
        "Bahasa Indonesia",
        "Matematika",
        "Ilmu Pengetahuan Alam dan Sosial (IPAS)",
        "Seni dan Budaya",
        "Pendidikan Jasmani Olahraga dan Kesehatan (PJOK)",
        "Bahasa Sasak"
    ]

    const grades = [
        { value: '1', label: 'Kelas 1' },
        { value: '2', label: 'Kelas 2' },
        { value: '3', label: 'Kelas 3' },
        { value: '4', label: 'Kelas 4' },
        { value: '5', label: 'Kelas 5' },
        { value: '6', label: 'Kelas 6' }
    ]

    const geminiModels = [
        { value: 'gemini-3-flash-preview', label: 'Gemini 3 Flash' },
        { value: 'gemini-3-pro-preview', label: 'Gemini 3 Pro' },
        { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
        { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
        { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' }
    ]

    const examTypes = [
        'Asesmen Sumatif Akhir Semester Ganjil',
        'Asesmen Sumatif Akhir Semester Genap',
        'Ujian Madrasah',
        'Input Manual'
    ]

    return {
        curricula,
        subjects,
        grades,
        geminiModels,
        examTypes,
        getAcademicYear
    }
}
