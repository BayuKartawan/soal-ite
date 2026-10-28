import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const workerDir = path.resolve(__dirname, '..')
const seedPath = path.resolve(workerDir, 'src/db/seed_users.sql')
const rawSql = fs.readFileSync(seedPath, 'utf-8')

// Hapus komentar SQL
const noComments = rawSql.replace(/--.*$/gm, '')

// Pisahkan berdasarkan semicolon (;)
const statements = noComments
  .split(';')
  .map(s => s.trim().replace(/\s+/g, ' '))
  .filter(s => s.length > 0)

const isRemote = process.argv.includes('--remote')
const targetFlag = isRemote ? '--remote' : '--local'
const dbTarget = process.argv.find(arg => arg.startsWith('--db='))?.replace('--db=', '') || 'sopokdate-db'

console.log(`\n🌱 Seeding Data Users ke Database D1: "${dbTarget}" (${isRemote ? 'REMOTE Cloudflare' : 'LOKAL'})`)
console.log(`Ditemukan ${statements.length} perintah SQL di seed_users.sql.\n`)

for (let i = 0; i < statements.length; i++) {
  const stmt = statements[i]
  const preview = stmt.substring(0, 50)
  process.stdout.write(`[${i + 1}/${statements.length}] Menjalankan: ${preview}... `)
  
  const escapedStmt = stmt.replace(/"/g, '\\"')
  const cmd = `npx wrangler d1 execute ${dbTarget} ${targetFlag} --command "${escapedStmt}"`
  
  try {
    execSync(cmd, { cwd: workerDir, stdio: 'pipe' })
    console.log('✅ OK')
  } catch (err) {
    console.log('❌ Gagal!')
    console.error(err.stdout ? err.stdout.toString() : err.message)
    process.exit(1)
  }
}

console.log(`\n🎉 Selesai! Data users dan GTK berhasil dimasukkan ke database D1 "${dbTarget}" (${isRemote ? 'Remote' : 'Lokal'})!`)
console.log(`\nAkun yang dapat digunakan untuk login:`)
console.log(`- Username: bayu             | Password: password123 (Guru)`)
console.log(`- Username: budi_santoso     | Password: password123 (Guru)`)
console.log(`- Username: siti_nurhaliza   | Password: password123 (Guru)`)
console.log(`- Username: dewi_lestari     | Password: password123 (Guru)`)
console.log(`- Username: admin            | Password: password123 (Admin)`)
console.log(`- Username: guru_nonaktif    | Password: password123 (Contoh Akun Nonaktif)\n`)
