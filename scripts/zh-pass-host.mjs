/**
 * Chinese pass for the HOST-side user-visible status messages.
 *
 * These strings never reach client.js: `connection-check.mjs`,
 * `connection-status.mjs` and `embedding-check.mjs` build the hint text that the
 * settings card renders, so they need their own anchored pass.
 *
 *   node scripts/zh-pass-host.mjs <plugin-dir> [--dry]
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
if (!dir) {
  console.error('usage: node scripts/zh-pass-host.mjs <plugin-dir> [--dry]')
  process.exit(2)
}
const dry = process.argv.includes('--dry')

const FILES = {
  'connection-check.mjs': [
    ["'Connected to Milvus.'", "'已连接到 Milvus。'"],
    ["'The configured credential is unavailable.'", "'配置的凭据不可用。'"],
    ["'Could not connect to or authenticate with this Milvus profile.'", "'无法连接或通过该 Milvus 配置的认证。'"],
  ],
  'connection-status.mjs': [
    ["'This profile is no longer configured.'", "'该连接配置已不存在。'"],
    ["'Connected, but this database has no collections.'", "'已连接，但该数据库里没有集合。'"],
    ['`Found ${collections.length} collection${collections.length === 1 ? \'\' : \'s\'}.`',
      '`找到 ${collections.length} 个集合。`'],
    ['`Inspected ${inspected.collection.name}.`', '`已检查 ${inspected.collection.name}。`'],
  ],
  'embedding-check.mjs': [
    ["'Connected to the embedding provider.'", "'已连接到向量模型提供方。'"],
    ["'The configured embedding API key is unavailable.'", "'配置的向量模型 API Key 不可用。'"],
    ["'Could not authenticate with or call this embedding provider profile.'", "'无法通过该向量模型配置的认证，或调用失败。'"],
  ],
}

let totalHits = 0
let totalMisses = 0

for (const [file, rules] of Object.entries(FILES)) {
  const path = join(dir, file)
  if (!existsSync(path)) {
    console.log(`  skip ${file} (not found)`)
    continue
  }
  const before = readFileSync(path, 'utf8')
  let after = before
  for (const [from, to] of rules) {
    if (after.includes(from)) {
      after = after.split(from).join(to)
      totalHits += 1
      console.log(`  hit   ${file}: ${from.slice(0, 58)}`)
    } else {
      totalMisses += 1
      console.log(`  miss  ${file}: ${from.slice(0, 58)}`)
    }
  }
  if (!dry && after !== before) writeFileSync(path, after)
}

console.log(`\n${totalHits} 条生效，${totalMisses} 条未命中${dry ? '（dry run，未写入）' : ''}`)
