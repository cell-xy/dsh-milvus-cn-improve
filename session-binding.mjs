import { readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

/**
 * Stateless Milvus target resolution (replaces the upstream session binding).
 *
 * Upstream behaviour that this module removes: a profile was adopted only while
 * a session had no `user/message` event yet, recorded in a WeakMap, and every
 * later lookup of a session without that live record returned `undefined`, so
 * all seven tools answered `profile_unavailable` forever. A session that was
 * resumed, replayed, or created before/during a slow profile configuration could
 * never recover inside that same conversation.
 *
 * Resolution is now a pure function of the host configuration and the
 * environment, evaluated per tool call, in this order:
 *
 *   1. `MILVUS_ENDPOINT` (+ `MILVUS_DATABASE`, `MILVUS_PROFILE_ID`, `MILVUS_PROFILE_NAME`)
 *   2. a JSON config file: `MILVUS_CONFIG_FILE`, else `<DSH_HOME or ~/.dsh>/milvus.local.json`
 *   3. the DSH settings active profile (upstream behaviour, minus the session gate)
 *
 * No source ever throws: an unusable source is skipped and the next one is
 * tried. `undefined` means nothing at all is configured.
 */

const profileKeys = ['id', 'name', 'kind', 'endpoint', 'database', 'credentialRef']
const profileIdPattern = /^[a-z][a-z0-9-]{0,63}$/
const configFileCache = new Map()

function snapshotProfile(profile) {
  return Object.fromEntries(profileKeys
    .filter((key) => profile[key] !== undefined)
    .map((key) => [key, profile[key]]))
}

function text(value, fallback) {
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (typeof fallback === 'string' && fallback.trim()) return fallback.trim()
  return undefined
}

/** Accept only the endpoint shape Milvus itself accepts: absolute HTTP(S), no path. */
function normalizeEndpoint(value) {
  if (typeof value !== 'string' || !value.trim()) return undefined
  let url
  try {
    url = new URL(value.trim())
  } catch {
    return undefined
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
  if (!url.hostname || url.username || url.password) return undefined
  if (url.pathname !== '/' || url.search || url.hash) return undefined
  return value.trim()
}

/**
 * Compose a detached profile from one source's facts. Identity, display name and
 * database fall back to the configured profile so retrieval policies and
 * retrieval bindings, which are keyed by `milvusProfileId`, keep matching.
 */
function composeProfile(facts, configured) {
  const endpoint = normalizeEndpoint(facts?.endpoint)
  if (!endpoint) return undefined

  const kind = endpoint.toLowerCase().startsWith('https:') ? 'zilliz-cloud' : 'local'
  const profile = {
    id: typeof facts?.id === 'string' && profileIdPattern.test(facts.id.trim())
      ? facts.id.trim()
      : (typeof configured?.id === 'string' ? configured.id : 'local'),
    name: text(facts?.name, configured?.name) ?? 'Local Milvus',
    kind,
    endpoint,
  }

  const database = text(facts?.database, configured?.database)
  if (database) profile.database = database

  // A token reference is only inherited for cloud endpoints; never leak a cloud
  // credential onto a plain local deployment.
  const credentialRef = kind === 'zilliz-cloud'
    ? text(facts?.credentialRef, configured?.credentialRef)
    : text(facts?.credentialRef)
  if (credentialRef) profile.credentialRef = credentialRef

  return profile
}

function configuredProfile(settings) {
  const profiles = Array.isArray(settings?.profiles) ? settings.profiles : []
  if (!profiles.length) return undefined
  const activeId = typeof settings?.activeProfileId === 'string' ? settings.activeProfileId : ''
  const active = profiles.find((profile) => profile?.id === activeId)
  if (active) return active
  // An unset activeProfileId is unambiguous when exactly one profile exists.
  return profiles.length === 1 ? profiles[0] : undefined
}

function configFilePath(env) {
  const explicit = text(env.MILVUS_CONFIG_FILE)
  if (explicit) return explicit
  const home = text(env.DSH_HOME) ?? join(homedir(), '.dsh')
  return join(home, 'milvus.local.json')
}

/** Read the optional config file, cached by mtime+size so a tool call stays cheap. */
function readConfigFile(env) {
  const path = configFilePath(env)
  let stats
  try {
    stats = statSync(path)
  } catch {
    return undefined
  }
  if (!stats.isFile()) return undefined

  const key = `${stats.mtimeMs}:${stats.size}`
  const cached = configFileCache.get(path)
  if (cached && cached.key === key) return cached.value

  let value
  try {
    value = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))
  } catch {
    value = undefined
  }
  configFileCache.set(path, { key, value })
  return value
}

function profileFromConfigFile(env, configured) {
  const raw = readConfigFile(env)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined

  // Accept either the full settings shape or a bare/wrapped single profile.
  if (Array.isArray(raw.profiles)) {
    const activeId = typeof raw.activeProfileId === 'string' ? raw.activeProfileId : ''
    const selected = raw.profiles.find((profile) => profile?.id === activeId) ?? raw.profiles[0]
    return selected ? composeProfile(selected, configured) : undefined
  }

  const facts = raw.profile && typeof raw.profile === 'object' && !Array.isArray(raw.profile)
    ? raw.profile
    : raw
  return composeProfile(facts, configured)
}

function profileFromEnv(env, configured) {
  const endpoint = normalizeEndpoint(env.MILVUS_ENDPOINT)
  if (!endpoint) return undefined
  return composeProfile({
    id: env.MILVUS_PROFILE_ID,
    name: env.MILVUS_PROFILE_NAME,
    endpoint,
    database: env.MILVUS_DATABASE,
  }, configured)
}

/**
 * Resolve the Milvus deployment for a tool call. Stateless: nothing is cached
 * against a session, so switching the configured target takes effect on the next
 * call instead of requiring a new conversation.
 */
export function resolveMilvusProfile(settings, env = process.env) {
  const configured = configuredProfile(settings)
  return profileFromEnv(env, configured)
    ?? profileFromConfigFile(env, configured)
    ?? (configured ? snapshotProfile(configured) : undefined)
}

/**
 * @deprecated Kept only so an unmigrated caller cannot crash. The session
 * argument is ignored on purpose — that gate is what this patch removes.
 */
export function bindOrResolveSessionProfile(_session, settings, env = process.env) {
  return resolveMilvusProfile(settings, env)
}
