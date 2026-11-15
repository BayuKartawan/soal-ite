/**
/**
 * System Cache API Data — Optimasi Fetch, Akselerasi UI, & Penghematan Kuota D1 (Rows Read)
 * 
 * Fitur:
 * 1. Multi-tier Cache: In-Memory (0ms) + SessionStorage (bertahan saat navigasi/reload tab).
 * 2. In-Flight Request Deduplication: Menghindari multiple request identik yang terpicu bersamaan.
 * 3. Smart TTL (Time-To-Live): Data kadaluarsa otomatis ter-refresh.
 * 4. Tag/Pattern Based Cache Invalidation: Otomatis menghapus cache saat operasi POST/PUT/DELETE terjadi.
 * 5. Binary Cache: Cache binary file template docx agar tidak berulang kali diunduh.
 * 6. User Scoped: Cache dipisahkan per user aktif untuk mencegah tabrakan data antar role/guru.
 */

export interface CacheEntry<T = any> {
  data: T
  timestamp: number
  expiresAt: number
  key: string
  userKey: string
}

export interface CacheOptions {
  /** Masa aktif cache dalam milidetik (default: 5 menit = 300_000 ms) */
  ttl?: number
  /** Jika true, abaikan cache dan ambil data segar dari server */
  forceRefresh?: boolean
  /** Penyimpanan cache: 'session' (default), 'memory', atau 'none' */
  storage?: 'session' | 'memory' | 'none'
  /** Tag kustom untuk invalidasi spesifik */
  tag?: string
}

const STORAGE_PREFIX = 'sq_cache_'
const memoryCache = new Map<string, CacheEntry>()
const binaryCache = new Map<string, ArrayBuffer>()
const pendingRequests = new Map<string, Promise<any>>()

/**
 * Dapatkan identifier user saat ini untuk isolasi cache
 */
function getCurrentUserKey(): string {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 'anon'
  try {
    const rawUser = localStorage.getItem('auth_user')
    if (rawUser) {
      const user = JSON.parse(rawUser)
      return `user_${user.id || user.username || 'anon'}`
    }
  } catch {}
  return 'anon'
}

/**
 * Bangun cache key yang aman dan terisolasi per user
 */
export function buildCacheKey(urlOrPath: string, extra: string = ''): string {
  const userKey = getCurrentUserKey()
  return `${userKey}:${urlOrPath}${extra ? ':' + extra : ''}`
}

/**
 * Ambil data dari cache (Memory -> SessionStorage)
 */
export function getCachedData<T = any>(key: string): T | null {
  const now = Date.now()

  // 1. Cek In-Memory Cache (paling cepat, 0ms)
  if (memoryCache.has(key)) {
    const entry = memoryCache.get(key)!
    if (entry.expiresAt > now) {
      return entry.data as T
    }
    // Expired
    memoryCache.delete(key)
  }

  // 2. Cek SessionStorage (jika di browser)
  if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
    try {
      const storageKey = STORAGE_PREFIX + key
      const raw = sessionStorage.getItem(storageKey)
      if (raw) {
        const entry: CacheEntry<T> = JSON.parse(raw)
        if (entry && entry.expiresAt > now) {
          // Rehidrasi ke memory cache untuk akses super cepat berikutnya
          memoryCache.set(key, entry)
          return entry.data
        }
        sessionStorage.removeItem(storageKey)
      }
    } catch (e) {
      // Fallback jika error parsing
    }
  }

  return null
}

/**
 * Simpan data ke cache dengan TTL tertentu
 */
export function setCachedData<T = any>(
  key: string,
  data: T,
  ttlMs: number = 300_000,
  storage: 'session' | 'memory' | 'none' = 'session'
): void {
  if (storage === 'none' || ttlMs <= 0) return

  const now = Date.now()
  const entry: CacheEntry<T> = {
    data,
    timestamp: now,
    expiresAt: now + ttlMs,
    key,
    userKey: getCurrentUserKey()
  }

  // Selalu simpan di memory cache
  memoryCache.set(key, entry)

  // Simpan di SessionStorage jika diminta
  if (storage === 'session' && typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
    try {
      const storageKey = STORAGE_PREFIX + key
      sessionStorage.setItem(storageKey, JSON.stringify(entry))
    } catch (e) {
      // Tangani QuotaExceededError tanpa merusak alur aplikasi
      console.warn('SessionStorage penuh, cache dialihkan murni ke memory cache')
    }
  }
}

/**
 * Request Deduplication: Jika ada panggilan fetch identik yang sedang berjalan,
 * gunakan promise yang sama alih-alih menembak server 2x atau lebih.
 */
export async function deduplicateRequest<T>(
  key: string,
  fetcher: () => Promise<T>
): Promise<T> {
  if (pendingRequests.has(key)) {
    return pendingRequests.get(key)! as Promise<T>
  }

  const promise = fetcher().finally(() => {
    pendingRequests.delete(key)
  })

  pendingRequests.set(key, promise)
  return promise
}

/**
 * Invalidate cache berdasarkan kata kunci atau pattern
 */
export function invalidateCache(pattern: string | RegExp): void {
  const isRegex = pattern instanceof RegExp

  // 1. Bersihkan memory cache
  for (const key of memoryCache.keys()) {
    const match = isRegex ? pattern.test(key) : key.includes(pattern)
    if (match) {
      memoryCache.delete(key)
    }
  }

  // 2. Bersihkan binary cache
  for (const key of binaryCache.keys()) {
    const match = isRegex ? pattern.test(key) : key.includes(pattern)
    if (match) {
      binaryCache.delete(key)
    }
  }

  // 3. Bersihkan sessionStorage
  if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < sessionStorage.length; i++) {
        const fullKey = sessionStorage.key(i)
        if (fullKey && fullKey.startsWith(STORAGE_PREFIX)) {
          const stripped = fullKey.substring(STORAGE_PREFIX.length)
          const match = isRegex ? pattern.test(stripped) : stripped.includes(pattern)
          if (match) {
            keysToRemove.push(fullKey)
          }
        }
      }
      for (const k of keysToRemove) {
        sessionStorage.removeItem(k)
      }
    } catch (e) {}
  }
}

/**
 * Otomatis invalidasi cache sesuai rute mutasi API (POST, PUT, DELETE)
 */
export function autoInvalidateOnMutation(urlOrPath: string): void {
  const normalized = urlOrPath.toLowerCase()

  if (normalized.includes('/quizzes') || normalized.includes('/quiz')) {
    invalidateCache('/api/db/quizzes')
  }
  if (normalized.includes('/kisi-kisi') || normalized.includes('/kisi')) {
    invalidateCache('/api/db/kisi-kisi')
  }
  if (normalized.includes('/scans') || normalized.includes('/scan')) {
    invalidateCache('/api/db/scans')
  }
  if (normalized.includes('/settings') || normalized.includes('/setting')) {
    invalidateCache('/api/db/settings')
  }
  if (normalized.includes('/images') || normalized.includes('/image')) {
    invalidateCache('/api/images')
  }
  if (normalized.includes('/docx') || normalized.includes('/templates') || normalized.includes('/template')) {
    invalidateCache('/api/db/docx')
    invalidateCache('templates')
    binaryCache.clear()
  }
  if (normalized.includes('/r2')) {
    invalidateCache('/api/r2')
    binaryCache.clear()
  }
  if (normalized.includes('/sync')) {
    clearAllApiCache()
  }
}

/**
 * Hapus seluruh cache API (digunakan saat logout atau pergantian user)
 */
export function clearAllApiCache(): void {
  memoryCache.clear()
  binaryCache.clear()
  pendingRequests.clear()

  if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < sessionStorage.length; i++) {
        const fullKey = sessionStorage.key(i)
        if (fullKey && fullKey.startsWith(STORAGE_PREFIX)) {
          keysToRemove.push(fullKey)
        }
      }
      for (const k of keysToRemove) {
        sessionStorage.removeItem(k)
      }
    } catch (e) {}
  }
}

/**
 * Wrapper universal `cachedFetch` untuk panggilan HTTP GET dengan sistem caching
 */
export async function cachedFetch<T = any>(
  url: string,
  init?: RequestInit,
  cacheOpts: CacheOptions = {}
): Promise<T> {
  const method = (init?.method || 'GET').toUpperCase()

  // Jika mutasi (POST, PUT, DELETE, PATCH), jalankan fetch biasa & trigger auto invalidasi
  if (method !== 'GET') {
    const res = await fetch(url, init)
    if (res.ok) {
      autoInvalidateOnMutation(url)
    }
    return res as unknown as T
  }

  // Jika method GET:
  const ttl = cacheOpts.ttl ?? 300_000 // default 5 menit
  const cacheKey = buildCacheKey(url, JSON.stringify(init?.headers || {}))

  // Cek cache jika tidak dipaksa refresh
  if (!cacheOpts.forceRefresh) {
    const cached = getCachedData<T>(cacheKey)
    if (cached !== null) {
      return cached
    }
  }

  // Deduplikasi & fetch ke server
  return deduplicateRequest<T>(cacheKey, async () => {
    const res = await fetch(url, init)
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`)
    }
    const data = await res.json()
    setCachedData(cacheKey, data, ttl, cacheOpts.storage || 'session')
    return data
  })
}

/**
 * Hapus cache binary (opsional berdasarkan pola)
 */
export function clearBinaryCache(pattern?: string | RegExp): void {
  if (!pattern) {
    binaryCache.clear()
    return
  }
  const isRegex = pattern instanceof RegExp
  for (const key of binaryCache.keys()) {
    const match = isRegex ? pattern.test(key) : key.includes(pattern)
    if (match) {
      binaryCache.delete(key)
    }
  }
}

/**
 * Cache khusus untuk file binary statis (seperti template docx) agar tidak di-download berulang-ulang
 */
export async function cachedFetchArrayBuffer(
  url: string,
  cacheOpts: CacheOptions = {}
): Promise<ArrayBuffer> {
  if (!cacheOpts.forceRefresh && binaryCache.has(url)) {
    // Kembalikan salinan buffer agar tidak corrupt saat dimanipulasi PizZip
    return binaryCache.get(url)!.slice(0)
  }

  return deduplicateRequest<ArrayBuffer>(`bin:${url}`, async () => {
    const fetchInit: RequestInit = {}
    if (cacheOpts.forceRefresh) {
      fetchInit.cache = 'no-cache'
      fetchInit.headers = {
        'Pragma': 'no-cache',
        'Cache-Control': 'no-cache'
      }
    }
    const res = await fetch(url, fetchInit)
    if (!res.ok) {
      throw new Error(`Gagal mengunduh file binary (${url}): ${res.statusText}`)
    }
    const buffer = await res.arrayBuffer()
    binaryCache.set(url, buffer)
    return buffer.slice(0)
  })
}

