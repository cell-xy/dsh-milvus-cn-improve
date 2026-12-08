/**
 * Applies the Chinese UI text pass to a client bundle.
 *
 * Replacements are anchored to complete string literals (`'…'`, `"…"` or a
 * template literal) and ordered longest-first. Anchoring matters: an unanchored
 * word like `Model` also occurs inside identifiers such as `embeddingModelsFor`,
 * so a bare replace would corrupt the code.
 *
 *   node scripts/zh-pass.mjs <client.js> [--dry]
 */
import { readFileSync, writeFileSync } from 'node:fs'

const target = process.argv[2]
if (!target) {
  console.error('usage: node scripts/zh-pass.mjs <client.js> [--dry]')
  process.exit(2)
}
const dry = process.argv.includes('--dry')

/** [english, chinese] — quoted string literals only, longest first. */
const LITERALS = [
  ['Connect Milvus, choose a collection, and DSH will show what already works. Embedding setup appears only when you enable semantic search.',
    '连接 Milvus、选择集合，DSH 会显示当前已经可用的检索能力。语义检索的配置只在你启用它时出现。'],
  ['DSH embeds query text on the Host. The generated vector stays in memory and is sent only to Milvus.',
    '查询文本在宿主侧完成向量化，生成的向量只存在内存中并发给 Milvus。'],
  ['Choose a collection to see what search already works. Fields and routes come from its Milvus schema.',
    '选择一个集合即可看到当前可用的检索能力。字段与检索路由都来自它的 Milvus schema。'],
  ['Only dimensions supported by the selected model can be chosen. The field must also contain vectors from that exact model.',
    '只能选择该模型支持的目标维度；此外该字段中已有的向量必须由同一个模型生成。'],
  ['This collection has no schema-proven BM25 route, so there is no route or hybrid ranking to configure.',
    '这个集合没有可用的 BM25 路由，因此没有路由或混合排序需要配置。'],
  ['This collection has no FloatVector field, so semantic search cannot be enabled here.',
    '这个集合没有 FloatVector 字段，无法在此启用语义检索。'],
  ['The selected model cannot produce this vector field dimension. Choose a compatible model or field.',
    '所选模型无法产出该字段的维度，请换一个兼容的模型或字段。'],
  ['Select and inspect a collection to configure collection-specific settings.',
    '先选择并检查一个集合，才能配置该集合的专属设置。'],
  ['Mappings, BM25 route, and hybrid ranking',
    '字段映射、BM25 路由与混合排序'],
  ['Required. Saved only in dsh Credentials.',
    '必填，只保存在 dsh 凭据中。'],
  ['Already configured. Leave empty to keep it.',
    '已配置过，留空则保持不变。'],
  ['Ready · filter and return scalar fields',
    '可用 · 支持过滤并返回标量字段'],
  ['Choose one valid route in Advanced settings',
    '请在「高级设置」中选定一个有效路由'],
  ['No schema-proven Milvus BM25 route',
    '没有可用的 Milvus BM25 路由'],
  ['Add an embedding provider and vector-field mapping',
    '添加向量模型提供方并完成字段映射'],
  ['Configured model cannot produce',
    '已配置的模型无法产出'],
  ['Select a compatible FloatVector field',
    '选择一个兼容的 FloatVector 字段'],
  ['No FloatVector field found',
    '未找到 FloatVector 字段'],
  ['Embedding API key required',
    '需要向量模型的 API Key'],
  ['Requires a valid BM25 route and semantic search',
    '需要有效的 BM25 路由与语义检索'],
  ['Enable semantic search first',
    '请先启用语义检索'],
  ['Restore automatic defaults',
    '恢复自动默认'],
  ['Create advanced defaults',
    '创建高级默认'],
  ['Save advanced defaults',
    '保存高级默认'],
  ['Enable semantic search',
    '启用语义检索'],
  ['Change semantic search',
    '修改语义检索'],
  ['Save semantic setup',
    '保存语义设置'],
  ['Test provider',
    '测试提供方'],
  ['Vector field mapping',
    '字段映射'],
  ['Connection management',
    '连接管理'],
  ['Current connection',
    '当前连接'],
  ['Remove connection',
    '移除连接'],
  ['Add another connection',
    '添加另一个连接'],
  ['Saved connection',
    '已保存的连接'],
  ['Add optional authentication',
    '添加可选鉴权'],
  ['Use for new sessions',
    '设为新会话默认'],
  ['Test connection',
    '测试连接'],
  ['Change connection',
    '更换连接'],
  ['Save connection',
    '保存连接'],
  ['Database (optional)',
    '数据库（可选）'],
  ['Local Milvus Standalone',
    '本地 Milvus Standalone'],
  ['Milvus token',
    'Milvus 令牌'],
  ['Embedding provider',
    '向量模型提供方'],
  ['Search capabilities',
    '检索能力'],
  ['Collections loaded',
    '集合已加载'],
  ['Inspected by DSH',
    '已由 DSH 检查'],
  ['Could not inspect',
    '无法检查'],
  ['Select a collection',
    '选择一个集合'],
  ['Loading collections…',
    '正在加载集合…'],
  ['Inspect again',
    '重新检查'],
  ['Advanced settings',
    '高级设置'],
  ['Scalar query',
    '标量查询'],
  ['BM25 search',
    'BM25 检索'],
  ['Semantic search',
    '语义检索'],
  ['Hybrid search',
    '混合检索'],
  ['Vector field',
    '向量字段'],
  ['Not tested',
    '未测试'],
  ['Connected',
    '已连接'],
  ['Needs attention',
    '需要处理'],
  ['Endpoint',
    '服务地址'],
  ['Deployment',
    '部署类型'],
  ['Refresh',
    '刷新'],
  ['Database',
    '数据库'],
  ['Model',
    '模型'],
  ['Close',
    '关闭'],
  ['Cancel',
    '取消'],
  ['Enable',
    '启用'],
  ['Change',
    '修改'],
  ['Connection',
    '连接'],
  ['Collection',
    '集合'],
]

/** Template literals, matched with their backticks so no code is touched. */
const TEMPLATES = [
  ['`New ${definition.label} provider`', '`新建 ${definition.label} 提供方`'],
  ['`Use ${profile.name} · ${profile.model}`', '`使用 ${profile.name} · ${profile.model}`'],
  ['`${embeddingProviderLabel(semanticProvider)} API key`', '`${embeddingProviderLabel(semanticProvider)} API Key`'],
  ["`Database: ${selected.database || 'default'}`", "`数据库：${selected.database || 'default'}`"],
  ['`Remove ${selected.name} and its collection mappings?`', '`确定移除 ${selected.name} 及其集合映射吗？`'],
]

const original = readFileSync(target, 'utf8')
let text = original
const report = []

function applyAnchored(from, to) {
  let count = 0
  for (const quote of ["'", '"']) {
    const needle = `${quote}${from}${quote}`
    const replacement = `${quote}${to}${quote}`
    let index = text.indexOf(needle)
    while (index !== -1) {
      count += 1
      text = text.slice(0, index) + replacement + text.slice(index + needle.length)
      index = text.indexOf(needle, index + replacement.length)
    }
  }
  return count
}

for (const [from, to] of LITERALS) {
  const count = applyAnchored(from, to)
  report.push({ from, count })
}
for (const [from, to] of TEMPLATES) {
  let count = 0
  let index = text.indexOf(from)
  while (index !== -1) {
    count += 1
    text = text.slice(0, index) + to + text.slice(index + from.length)
    index = text.indexOf(from, index + to.length)
  }
  report.push({ from, count })
}

const hits = report.filter((entry) => entry.count > 0)
const misses = report.filter((entry) => entry.count === 0)

for (const entry of hits) console.log(`  ${String(entry.count).padStart(2)}×  ${entry.from.slice(0, 64)}`)
if (misses.length) {
  console.log(`\n  ${misses.length} 条未命中：`)
  for (const entry of misses) console.log(`      ${entry.from.slice(0, 64)}`)
}

if (!dry && text !== original) writeFileSync(target, text)
console.log(`\n${hits.length} 条生效 / ${report.length} 条映射，${misses.length} 条未命中${dry ? '（dry run，未写入）' : ''}`)
