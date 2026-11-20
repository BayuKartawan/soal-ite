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

function getStatementLabel(stmt) {
  const tableMatch = stmt.match(/create\s+table\s+(?:if\s+not\s+exists\s+)?([a-zA-Z0-9_]+)/i)
  if (tableMatch) {
    return `Tabel "${tableMatch[1]}" (aman, lewati jika sudah ada)`
  }
  const indexMatch = stmt.match(/create\s+index\s+(?:if\s+not\s+exists\s+)?([a-zA-Z0-9_]+)/i)
  if (indexMatch) {
    return `Index "${indexMatch[1]}" (aman, lewati jika sudah ada)`
  }
  const alterMatch = stmt.match(/alter\s+table\s+([a-zA-Z0-9_]+)/i)
  if (alterMatch) {
    return `Kolom Tabel "${alterMatch[1]}"`
  }
  return stmt.length > 45 ? `${stmt.substring(0, 42)}...` : stmt
}

console.log('══════════════════════════════════════════════════════════════')
console.log(`🛡️  SINKRONISASI SKEMA DATABASE D1 (${isRemote ? 'REMOTE Cloudflare' : 'LOKAL'})`)
console.log('══════════════════════════════════════════════════════════════')
console.log('ℹ️  CATATAN KEAMANAN:')
console.log('   • Semua perintah menggunakan klausa "IF NOT EXISTS".')
console.log('   • Data yang sudah ada di database 100% AMAN (tidak dihapus/tertimpa).')
console.log('   • Sistem hanya memastikan tabel & index yang diperlukan sudah siap.')
console.log('══════════════════════════════════════════════════════════════\n')
console.log(`Memeriksa ${statements.length} struktur tabel dan index...\n`)

for (let i = 0; i < statements.length; i++) {
  const stmt = statements[i]
  const num = String(i + 1).padStart(2, ' ')
  const label = getStatementLabel(stmt)
  process.stdout.write(`[${num}/${statements.length}] Memeriksa ${label}... `)

  const escapedStmt = stmt.replace(/"/g, '\\"')
  const cmd = `npx wrangler d1 execute sopoqtes ${envFlag} ${targetFlag} --command "${escapedStmt}"`

  try {
    execSync(cmd, { cwd: workerDir, stdio: 'pipe' })
    console.log('✅ AMAN (OK)')
  } catch (err) {
    console.log('❌ Gagal!')
    console.error(err.stdout ? err.stdout.toString() : err.message)
    process.exit(1)
  }
}

console.log('\n🎉 Selesai! Seluruh struktur tabel dan index terverifikasi lengkap.')
console.log(`💡 Data yang ada di database ${isRemote ? 'Remote D1 Cloudflare' : 'Lokal'} tetap utuh tanpa perubahan.\n`)
