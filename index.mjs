import { credentialRef } from '@deepseek-ai/dsh-credentials'
import { createMilvusStatusFetchHandler, MILVUS_STATUS_ROUTE } from './connection-status.mjs'
import { createEmbeddingProvider } from './embedding-provider.mjs'
import { createMilvusTransport } from './milvus-transport.mjs'
import { registerMilvusTools } from './milvus-tools.mjs'
import { ProfileSettingsConfig, snapshotProfileSettings } from './profile-settings.mjs'
import { resolveMilvusProfile } from './session-binding.mjs'

/** Host half of the Milvus for DSH bundle. */
export const name = 'dsh-milvus-cn-improve'

// This namespace is the stable join key between the host-side settings
// registration and the dsh Web settings card. It must equal the loader entry id,
// which is the package name.
export const MILVUS_SETTINGS_NAMESPACE = 'dsh-milvus-cn-improve'
export { MILVUS_STATUS_ROUTE }

// Settings contain only deployment facts. Tokens and passwords belong in dsh
// Credentials and are rejected before the settings provider persists a change.
export const Config = ProfileSettingsConfig

export function apply(ctx, config) {
  const profileSource = () => snapshotProfileSettings(config)

  ctx.inject(['settings'], (settingsCtx) => {
    settingsCtx.effect(() => settingsCtx.settings.configure({ auto: false }, ctx.fiber))
  })

  ctx.inject(['connection', 'credentials'], (connectionCtx) => {
    const resolveCredential = (ref) => connectionCtx.credentials.resolve(credentialRef(ref))
    connectionCtx.connection.fetch.register({
      path: MILVUS_STATUS_ROUTE,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: createMilvusStatusFetchHandler({
        profileSource,
        resolveCredential,
        createTransport: (profile) => createMilvusTransport({ profile, resolveCredential }),
      }),
    })
  })

  ctx.inject(['credentials', 'tools', 'systemPrompt'], (sctx) => {
    // Resolved per call from host configuration and the environment. No session
    // object is consulted, so a session that never received the startup binding
    // still reaches the configured deployment.
    const boundProfileFor = () => resolveMilvusProfile(profileSource())
    const embeddingProvider = createEmbeddingProvider({
      resolveCredential: (ref) => sctx.credentials.resolve(credentialRef(ref)),
    })
    registerMilvusTools(sctx, {
      bindingFor: boundProfileFor,
      settingsFor: profileSource,
      embeddingProvider,
      createTransport: (profile) => createMilvusTransport({
        profile,
        resolveCredential: (ref) => sctx.credentials.resolve(credentialRef(ref)),
      }),
    })
    sctx.systemPrompt.section({
      name: 'tool:milvus',
      order: 110,
      text: 'Use Milvus tools only for the deployment configured for this DSH profile. Discover collections first, then describe a collection before getting, querying, or searching it. Use milvus_get for exact primary keys, milvus_query for scalar filters, milvus_search for configured dense retrieval, milvus_text_search for schema-proven BM25 full-text retrieval, and milvus_hybrid_search only when both routes are ready. Hybrid rerank defaults to RRF(k=60); pass a rerank parameter only when the user explicitly requests another RRF k or supplies both dense and BM25 weights. Do not guess a collection, field, vector field, BM25 route, partition, filter meaning, or missing weight: ask the user when discovery and schema inspection do not resolve ambiguity. Never silently fall back from hybrid to one route. All operations are read-only and never return vector fields or query vectors.',
    })
  })
}
