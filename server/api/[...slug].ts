/**
 * Nuxt Nitro Server API Wrapper
 *
 * Meneruskan (proxy) semua panggilan /api/** ke backend worker Cloudflare.
 * Menggunakan auto-import resmi Nitro/H3 (defineEventHandler, proxyRequest, getRequestURL).
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const configuredUrl = typeof config.workerUrl === 'string' ? config.workerUrl : ''
  const workerBaseUrl = (configuredUrl || process.env.WORKER_URL || process.env.VITE_WORKER_URL || 'http://127.0.0.1:8787').replace(/\/$/, '')
  const apiKey = (config.workerApiKey as string) || process.env.WORKER_API_KEY || (config.public?.workerApiKey as string) || process.env.VITE_WORKER_API_KEY || ''

  const url = getRequestURL(event)
  const target = `${workerBaseUrl}${url.pathname}${url.search}`

  const headers: Record<string, string> = {}
  if (apiKey && !getHeader(event, 'x-api-key')) {
    headers['x-api-key'] = apiKey
  }

  return proxyRequest(event, target, {
    headers
  })
})
