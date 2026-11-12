import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const workerDir = path.resolve(__dirname, '..')
const schemaPath = path.resolve(workerDir, 'src/db/schema.sql')
const rawSql = fs.readFileSync(schemaPath, 'utf-8')

// Hapus komentar SQL
const noComments = rawSql.replace(/--.*$/gm, '')

// Pisahkan berdasarkan semicolon (;)
const statements = noComments
  .split(';')
  .map(s => s.trim().replace(/\s+/g, ' '))
  .filter(s => s.length > 0)

const isRemote = process.argv.includes('--remote')
const targetFlag = isRemote ? '--remote' : '--local'
const envFlag = isRemote ? '--env production' : '--env dev'

console.log(`🚀 Pembaruan Skema Database D1 (${isRemote ? 'REMOTE Cloudflare' : 'LOKAL'})`)
console.log(`Ditemukan ${statements.length} perintah SQL di schema.sql.\n`)

for (let i = 0; i < statements.length; i++) {
  const stmt = statements[i]
  const preview = stmt.substring(0, 45)
  process.stdout.write(`[${i + 1}/${statements.length}] Menjalankan: ${preview}... `)
  
  const escapedStmt = stmt.replace(/"/g, '\\"')
  const cmd = `npx wrangler d1 execute sopoqtes ${envFlag} ${targetFlag} --command "${escapedStmt}"`
  
  try {
    execSync(cmd, { cwd: workerDir, stdio: 'pipe' })
    console.log('✅ OK')
  } catch (err) {
    console.log('❌ Gagal!')
    console.error(err.stdout ? err.stdout.toString() : err.message)
    process.exit(1)
  }
}

console.log(`\n🎉 Berhasil! Seluruh skema tabel dan index berhasil diperbarui di database ${isRemote ? 'Remote D1 Cloudflare' : 'Lokal'}!`)
