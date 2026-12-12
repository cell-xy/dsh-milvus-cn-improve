/**
 * Host half of dsh-milvus-kb.
 *
 * One authenticated Fetch route performs BM25 retrieval against a configured
 * Milvus collection and returns only scalar hit fields. The client half never
 * sees an endpoint, credential, or vector.
 */

export const name = 'dsh-milvus-kb'
export const KB_QUERY_ROUTE = '/api/dsh-milvus-kb.query'

const DEFAULTS = Object.freeze({
  endpoint: 'http://127.0.0.1:19530',
  database: '',
  collection: 'my_custom_kb',
  textField: '',
  sparseField: '',
  outputFields: ['id', 'text'],
  limit: 4,
})

const MAX_QUERY_CHARS = 2_000
const MAX_LIMIT = 20
/** Upper bound on attached collections per session: keeps the prompt bounded. */
const MAX_ATTACHED = 8

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : '')

export function resolveKbConfig(config = {}) {
  const limit = Number.isInteger(config.limit) && config.limit > 0
    ? Math.min(config.limit, MAX_LIMIT)
    : DEFAULTS.limit
  const outputFields = Array.isArray(config.outputFields)
    ? config.outputFields.filter((field) => typeof field === 'string' && field.trim())
    : []
  return {
    endpoint: text(config.endpoint) || DEFAULTS.endpoint,
    database: text(config.database),
    collection: text(config.collection) || DEFAULTS.collection,
    textField: text(config.textField),
    sparseField: text(config.sparseField),
    outputFields: outputFields.length ? outputFields : [...DEFAULTS.outputFields],
    limit,
  }
}

function typeOf(field) {
  return String(field?.dataType ?? field?.data_type ?? '').toLowerCase()
}

function nameOf(field) {
  return text(field?.name ?? field?.fieldName ?? field?.field_name)
}

/** Reads a name list that the SDK may expose as an array, a string, or params. */
function namesOf(source, keys) {
  if (!source) return []
  for (const key of keys) {
    const value = source[key]
    if (Array.isArray(value)) return value.filter((item) => typeof item === 'string')
    if (typeof value === 'string' && value) return [value]
  }
  const params = source.params
  if (Array.isArray(params)) {
    const collected = []
    for (const entry of params) {
      if (!entry || !keys.includes(entry.key)) continue
      if (typeof entry.value === 'string') collected.push(entry.value)
    }
    return collected
  }
  if (params && typeof params === 'object') {
    for (const key of keys) {
      const value = params[key]
      if (Array.isArray(value)) return value.filter((item) => typeof item === 'string')
      if (typeof value === 'string' && value) return [value]
    }
  }
  return []
}

/**
 * Sparse fields that Milvus actually indexes with the BM25 metric. A sparse
 * field alone proves nothing: `demo_collection` ships a SparseFloatVector with an
 * IP index and no BM25 Function, so text search there cannot work.
 */
function bm25IndexedFields(collection) {
  const indexes = Array.isArray(collection?.indexes) ? collection.indexes : []
  const fields = new Set()
  for (const index of indexes) {
    const metric = String(index?.metricType ?? index?.metric_type ?? '').toUpperCase()
    const field = text(index?.fieldName ?? index?.field_name)
    if (field && metric === 'BM25') fields.add(field)
  }
  return fields
}

/**
 * Derive the BM25 route from a live schema: prefer a declared function output,
 * then fall back to the only sparse field in the collection — but only when that
 * field is really BM25-indexed, so an unsupported collection fails loudly instead
 * of returning meaningless hits.
 */
export function deriveBm25Route(collection, config) {
  const fields = Array.isArray(collection?.fields) ? collection.fields : []
  const sparseFields = fields.filter((field) => typeOf(field).includes('sparse')).map(nameOf).filter(Boolean)
  const indexes = Array.isArray(collection?.indexes) ? collection.indexes : []
  const bm25Fields = bm25IndexedFields(collection)
  // Only trust the metric when the schema actually reported indexes.
  const hasIndexInfo = indexes.length > 0

  const configuredSparse = text(config.sparseField)
  const configuredText = text(config.textField)
  if (configuredSparse) {
    return { sparseField: configuredSparse, textField: configuredText || 'text' }
  }

  const functions = Array.isArray(collection?.functions) ? collection.functions : []
  for (const fn of functions) {
    const outputs = namesOf(fn, ['outputFieldNames', 'output_field_names', 'outputFields', 'output_fields'])
    const sparseOutput = outputs.find((field) => sparseFields.includes(field))
    if (!sparseOutput) continue
    if (hasIndexInfo && !bm25Fields.has(sparseOutput)) continue
    const inputs = namesOf(fn, ['inputFieldNames', 'input_field_names', 'inputFields', 'input_fields'])
    return { sparseField: sparseOutput, textField: configuredText || inputs[0] || 'text' }
  }

  if (sparseFields.length === 1) {
    if (hasIndexInfo && !bm25Fields.has(sparseFields[0])) return undefined
    const analyzer = fields.find((field) => (field.analyzerEnabled ?? field.enable_analyzer) === true)
    return {
      sparseField: sparseFields[0],
      textField: configuredText || nameOf(analyzer) || DEFAULTS.outputFields[1] || 'text',
    }
  }

  return undefined
}

function normalizeRows(payload) {
  const data = payload?.data ?? payload?.results
  if (!Array.isArray(data)) return []
  const rows = []
  for (const entry of data) {
    for (const row of Array.isArray(entry) ? entry : [entry]) {
      if (row && typeof row === 'object') rows.push(row)
    }
  }
  return rows
}

async function defaultClient(options) {
  const { HttpClient } = await import('@zilliz/milvus2-sdk-node')
  return new HttpClient(options)
}

export function createKbSearch({ config = {}, createClient } = {}) {
  const resolved = resolveKbConfig(config)
  const factory = createClient ?? defaultClient
  let clientPromise
  const routeCache = new Map()

  const dbName = () => (resolved.database ? { dbName: resolved.database } : {})

  async function client() {
    clientPromise ??= Promise.resolve(factory({
      endpoint: resolved.endpoint,
      ...(resolved.database ? { database: resolved.database } : {}),
      timeout: 10_000,
    })).catch((error) => {
      clientPromise = undefined
      throw error
    })
    return clientPromise
  }

  async function route(collectionName) {
    const name = text(collectionName) || resolved.collection
    if (!routeCache.has(name)) {
      routeCache.set(name, (async () => {
        const connection = await client()
        const described = await connection.describeCollection({ collectionName: name, ...dbName() })
        const data = described?.data ?? described
        if (!data || !Array.isArray(data.fields) || !data.fields.length) {
          throw new Error(`Collection "${name}" could not be described.`)
        }
        const derived = deriveBm25Route(data, resolved)
        if (!derived) {
          throw new Error(`Collection "${name}" has no BM25 route (no BM25 function or single sparse field).`)
        }
        return derived
      })().catch((error) => {
        routeCache.delete(name)
        throw error
      }))
    }
    return routeCache.get(name)
  }

  async function listCollections() {
    const connection = await client()
    const response = await connection.listCollections(dbName())
    const data = response?.data ?? response?.collections ?? []
    return (Array.isArray(data) ? data : [])
      .filter((name) => typeof name === 'string' && name)
      .sort((left, right) => left.localeCompare(right))
  }

  return {
    config: resolved,
    listCollections,
    async route(collectionName) {
      return route(collectionName)
    },
    async search({ query, collection, limit } = {}) {
      const clean = text(query)
      if (!clean) throw new Error('Search query is required.')
      if (clean.length > MAX_QUERY_CHARS) throw new Error(`Search query must be at most ${MAX_QUERY_CHARS} characters.`)

      const name = text(collection) || resolved.collection
      const { sparseField, textField } = await route(name)
      const max = Number.isInteger(limit) && limit > 0 ? Math.min(limit, MAX_LIMIT) : resolved.limit
      const connection = await client()
      const response = await connection.search({
        collectionName: name,
        data: [clean],
        annsField: sparseField,
        outputFields: resolved.outputFields,
        limit: max,
        ...dbName(),
      })
      const rows = normalizeRows(response)
      const hits = rows.map((row) => ({
        ...(row.id === undefined ? {} : { id: row.id }),
        ...(Number.isFinite(row.score) ? { score: row.score } : Number.isFinite(row.distance) ? { score: row.distance } : {}),
        ...(typeof row.text === 'string' ? { text: row.text } : {}),
      }))
      return {
        collection: name,
        textField,
        sparseField,
        limit: max,
        hits,
      }
    },
  }
}

function json(status, value) {
  return Response.json(value, { status, headers: { 'cache-control': 'no-store' } })
}

function failure(message) {
  return { ok: false, error: { message } }
}

/**
 * Prompt text injected for a session with one or more attached collections.
 * Accepts a single name for backwards compatibility with older callers.
 */
export function buildAttachInstructions(collections) {
  const list = (Array.isArray(collections) ? collections : [collections])
    .map((name) => (typeof name === 'string' ? name.trim() : ''))
    .filter(Boolean)
  if (!list.length) return ''

  const quoted = list.map((name) => `\`${name}\``).join('、')
  return [
    `【知识库】本对话已挂载 ${list.length} 个 Milvus 知识库集合：${quoted}。`,
    '',
    '回答与知识库内容相关的问题前，先用 milvus_text_search 检索相关的集合（每个可能相关的集合分别检索一次）：',
    '- collection：填上面列出的集合名之一，不要猜其它名字。',
    '- query：用空格分隔的中文关键词（例如「稀疏向量 稠密向量」）。这套 schema 的分析器不切词，整句常常零命中。',
    '- limit：按需取 3~5 条即可。',
    '',
    '综合所有命中片段回答，并在引用处标注序号与来源集合；某个集合没有相关命中时如实说明，不要编造。',
  ].join('\n')
}

/** Read one session's attachments as a normalized, deduplicated name list. */
function attachedOf(sessions, sessionId) {
  const raw = sessions.get(sessionId)
  if (!Array.isArray(raw)) return []
  return raw.filter((name) => typeof name === 'string' && name)
}

/** Store one session's attachments, deleting the entry when it becomes empty. */
function setAttached(sessions, sessionId, names) {
  const unique = [...new Set(names.filter((name) => typeof name === 'string' && name))]
  if (unique.length) sessions.set(sessionId, unique)
  else sessions.delete(sessionId)
  return unique
}

/** Authenticated Fetch handler for the composer's knowledge-base actions. */
export function createKbFetchHandler(options = {}) {
  const search = createKbSearch(options)
  // sessionId -> attached collection. In-memory by design: the attachment is a
  // live-session concern, re-established from the composer after a restart.
  const sessions = options.sessions ?? new Map()

  return async function handleKbQuery(request) {
    const contentType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase()
    if (contentType !== 'application/json') {
      return json(415, failure('Milvus knowledge-base requests must use JSON.'))
    }

    let body
    try {
      body = await request.json()
    } catch {
      return json(400, failure('Milvus knowledge-base request body must be JSON.'))
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json(400, failure('Milvus knowledge-base request must be an object.'))
    }

    try {
      if (body.action === 'collections') {
        return json(200, {
          ok: true,
          value: {
            collections: await search.listCollections(),
            defaultCollection: search.config.collection,
          },
        })
      }
      if (body.action === 'attach') {
        const sessionId = text(body.sessionId)
        if (!sessionId) return json(400, failure('sessionId is required to attach a knowledge base.'))
        const collection = text(body.collection) || search.config.collection
        const current = attachedOf(sessions, sessionId)
        if (!current.includes(collection) && current.length >= MAX_ATTACHED) {
          return json(200, failure(`At most ${MAX_ATTACHED} collections can be attached to one session.`))
        }
        const attached = setAttached(sessions, sessionId, [...current, collection])
        return json(200, { ok: true, value: { attached } })
      }
      if (body.action === 'detach') {
        const sessionId = text(body.sessionId)
        if (!sessionId) return json(400, failure('sessionId is required to detach a knowledge base.'))
        const one = text(body.collection)
        // Without a collection name this detaches every attached collection.
        const attached = one
          ? setAttached(sessions, sessionId, attachedOf(sessions, sessionId).filter((name) => name !== one))
          : setAttached(sessions, sessionId, [])
        return json(200, { ok: true, value: { attached } })
      }
      if (body.action === 'status') {
        return json(200, {
          ok: true,
          value: { attached: attachedOf(sessions, text(body.sessionId)) },
        })
      }
      return json(200, {
        ok: true,
        value: await search.search({
          query: body.query,
          collection: body.collection,
          limit: body.limit,
        }),
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (/ECONNREFUSED|ETIMEDOUT|fetch failed/i.test(message)) {
        return json(200, failure(`The Milvus deployment is unreachable at ${search.config.endpoint}.`))
      }
      return json(200, failure(message))
    }
  }
}

export function apply(ctx, config) {
  const sessions = new Map()
  const handler = createKbFetchHandler({ config, sessions })

  ctx.inject(['connection'], (connectionCtx) => {
    connectionCtx.connection.fetch.register({
      path: KB_QUERY_ROUTE,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: handler,
    })
  })

  // One dynamic prompt context per agent. The text is a function, so attaching or
  // detaching later needs no re-registration, and a session without attachments
  // contributes an empty string where the text is placed.
  ctx.on('agent/created', ({ agent }) => {
    const prompt = agent?.ctx?.systemPrompt
    if (!prompt || typeof prompt.context !== 'function') return
    prompt.context({
      name: 'dsh-milvus-kb',
      order: 500,
      text: () => buildAttachInstructions(attachedOf(sessions, String(agent.id))),
    })
  })
}
