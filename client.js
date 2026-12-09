/* Browser half of Milvus for DSH. React is supplied by dsh's module loader. */
globalThis.__ModuleLoader__.load({
  id: 'dsh-milvus-cn-improve',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const SETTINGS_NAMESPACE = 'dsh-milvus-cn-improve'
    const STATUS_ROUTE = '/api/dsh-milvus.status'

    const defaultIdentity = (kind) => kind === 'zilliz-cloud'
      ? { id: 'zilliz-cloud', name: 'Zilliz Cloud' }
      : { id: 'local', name: 'Local Milvus' }
    const nextIdentity = (kind, profiles) => {
      const base = defaultIdentity(kind)
      const ids = new Set(profiles.map((profile) => profile.id))
      const names = new Set(profiles.map((profile) => profile.name.trim().toLocaleLowerCase()))
      for (let ordinal = 1; ; ordinal += 1) {
        const identity = ordinal === 1
          ? base
          : { id: `${base.id}-${ordinal}`, name: `${base.name} ${ordinal}` }
        if (!ids.has(identity.id) && !names.has(identity.name.toLocaleLowerCase())) return identity
      }
    }
    const credentialRefFor = (id) => {
      const suffix = String(id).toUpperCase().replace(/[^A-Z0-9]/g, '_')
      return suffix ? `DSH_MILVUS_${suffix}_TOKEN` : ''
    }
    const embeddingProviders = {
      openai: {
        label: 'OpenAI', id: 'openai-embedding', name: 'OpenAI Embedding',
        models: ['text-embedding-3-small', 'text-embedding-3-large', 'text-embedding-ada-002'],
      },
      gemini: {
        label: 'Google Gemini', id: 'gemini-embedding', name: 'Gemini Embedding',
        models: ['gemini-embedding-2', 'gemini-embedding-001'],
      },
      cohere: {
        label: 'Cohere', id: 'cohere-embedding', name: 'Cohere Embedding',
        models: ['embed-v4.0', 'embed-english-v3.0', 'embed-english-light-v3.0', 'embed-multilingual-v3.0', 'embed-multilingual-light-v3.0'],
      },
      voyage: {
        label: 'Voyage AI', id: 'voyage-embedding', name: 'Voyage AI Embedding',
        models: ['voyage-4', 'voyage-4-large', 'voyage-4-lite', 'voyage-code-4', 'voyage-3.5', 'voyage-3.5-lite', 'voyage-code-3', 'voyage-finance-2', 'voyage-law-2'],
      },
      mistral: {
        label: 'Mistral AI', id: 'mistral-embedding', name: 'Mistral AI Embedding',
        models: ['mistral-embed', 'codestral-embed'],
      },
      jina: {
        label: 'Jina AI', id: 'jina-embedding', name: 'Jina AI Embedding',
        models: ['jina-embeddings-v5-text-small', 'jina-embeddings-v5-text-nano', 'jina-embeddings-v5-omni-small', 'jina-embeddings-v5-omni-nano', 'jina-embeddings-v4', 'jina-embeddings-v3'],
      },
      together: {
        label: 'Together AI', id: 'together-embedding', name: 'Together AI Embedding',
        models: ['intfloat/multilingual-e5-large-instruct'],
      },
      dashscope: {
        label: 'DashScope (阿里百炼)', id: 'dashscope-embedding', name: 'DashScope Embedding',
        models: ['text-embedding-v4', 'text-embedding-v3'],
      },
      zhipu: {
        label: '智谱 BigModel', id: 'zhipu-embedding', name: 'Zhipu Embedding',
        models: ['embedding-3', 'embedding-2'],
      },
      siliconflow: {
        label: 'SiliconFlow (硅基流动)', id: 'siliconflow-embedding', name: 'SiliconFlow Embedding',
        models: ['BAAI/bge-m3'],
      },
      ollama: {
        label: 'Ollama (本地)', id: 'ollama-embedding', name: 'Ollama Embedding',
        models: ['bge-m3', 'nomic-embed-text'],
      },
    }
    const embeddingDefaults = Object.fromEntries(Object.entries(embeddingProviders).map(([provider, definition]) => [provider, {
      id: definition.id,
      name: definition.name,
      model: definition.models[0],
    }]))
    const embeddingModelsFor = (provider) => embeddingProviders[provider]?.models ?? []
    const embeddingProviderLabel = (provider) => embeddingProviders[provider]?.label ?? provider
    const embeddingDimensionRules = {
      'text-embedding-3-small': { minimum: 1, maximum: 1536 },
      'text-embedding-3-large': { minimum: 1, maximum: 3072 },
      'text-embedding-ada-002': { values: [1536] },
      'gemini-embedding-2': { minimum: 128, maximum: 3072 },
      'gemini-embedding-001': { minimum: 128, maximum: 3072 },
      'embed-v4.0': { values: [256, 512, 1024, 1536] },
      'embed-english-v3.0': { values: [1024] },
      'embed-english-light-v3.0': { values: [384] },
      'embed-multilingual-v3.0': { values: [1024] },
      'embed-multilingual-light-v3.0': { values: [384] },
      'voyage-4-large': { values: [256, 512, 1024, 2048] },
      'voyage-4': { values: [256, 512, 1024, 2048] },
      'voyage-4-lite': { values: [256, 512, 1024, 2048] },
      'voyage-code-4': { values: [256, 512, 1024, 2048] },
      'voyage-3.5': { values: [256, 512, 1024, 2048] },
      'voyage-3.5-lite': { values: [256, 512, 1024, 2048] },
      'voyage-code-3': { values: [256, 512, 1024, 2048] },
      'voyage-finance-2': { values: [1024] },
      'voyage-law-2': { values: [1024] },
      'mistral-embed': { values: [1024] },
      'codestral-embed': { minimum: 1, maximum: 3072 },
      'jina-embeddings-v5-text-small': { values: [32, 64, 128, 256, 512, 768, 1024] },
      'jina-embeddings-v5-text-nano': { values: [32, 64, 128, 256, 512, 768] },
      'jina-embeddings-v5-omni-small': { values: [32, 64, 128, 256, 512, 768, 1024] },
      'jina-embeddings-v5-omni-nano': { values: [32, 64, 128, 256, 512, 768] },
      'jina-embeddings-v4': { values: [128, 256, 512, 1024, 2048] },
      'jina-embeddings-v3': { values: [32, 64, 128, 256, 512, 768, 1024] },
      'intfloat/multilingual-e5-large-instruct': { values: [1024] },
      'text-embedding-v4': { values: [1024] },
      'text-embedding-v3': { values: [1024] },
      'embedding-3': { minimum: 256, maximum: 2048 },
      'embedding-2': { values: [1024] },
      'BAAI/bge-m3': { values: [1024] },
      'bge-m3': { values: [1024] },
      'nomic-embed-text': { values: [768] },
    }
    const embeddingSupportsDimension = (model, dimension) => {
      const rule = embeddingDimensionRules[model]
      if (!rule || !Number.isInteger(dimension)) return false
      return rule.values
        ? rule.values.includes(dimension)
        : dimension >= rule.minimum && dimension <= rule.maximum
    }
    const nextEmbeddingIdentity = (provider, profiles) => {
      const base = embeddingDefaults[provider]
      const ids = new Set(profiles.map((profile) => profile.id))
      const names = new Set(profiles.map((profile) => profile.name.trim().toLocaleLowerCase()))
      for (let ordinal = 1; ; ordinal += 1) {
        const identity = ordinal === 1
          ? { id: base.id, name: base.name }
          : { id: `${base.id}-${ordinal}`, name: `${base.name} ${ordinal}` }
        if (!ids.has(identity.id) && !names.has(identity.name.toLocaleLowerCase())) return identity
      }
    }
    const embeddingCredentialRefFor = (provider, id) => {
      const suffix = String(id).toUpperCase().replace(/[^A-Z0-9]/g, '_')
      return suffix ? `DSH_EMBEDDING_${provider.toUpperCase()}_${suffix}_API_KEY` : ''
    }
    const emptyEmbeddingDraft = (provider = 'openai', profiles = []) => {
      const identity = nextEmbeddingIdentity(provider, profiles)
      return {
        ...identity,
        provider,
        model: embeddingDefaults[provider].model,
        credentialRef: embeddingCredentialRefFor(provider, identity.id),
      }
    }
    const bindingKey = (binding) => [binding.milvusProfileId, binding.collection, binding.vectorField].join('\u0000')
    const policyKey = (policy) => [policy.milvusProfileId, policy.collection].join('\u0000')
    const emptyDraft = (kind = 'local', profiles = []) => {
      const identity = nextIdentity(kind, profiles)
      return {
        ...identity,
        kind,
        endpoint: kind === 'local' ? 'http://127.0.0.1:19530' : '',
        database: kind === 'local' ? 'default' : '',
        credentialRef: kind === 'zilliz-cloud' ? credentialRefFor(identity.id) : '',
      }
    }
    const draftOf = (profile, profiles = []) => profile
      ? { ...emptyDraft(profile.kind, profiles), ...profile }
      : emptyDraft('local', profiles)

    /** A status-only credential projection. It never stores a token value. */
    class MilvusProfileController {
      constructor(scope, statusApi, credentialsApi) {
        this.scope = scope
        this.statusApi = statusApi
        this.credentialsApi = credentialsApi
        this.listeners = new Set()
        this.credentials = {}
        this.checks = {}
        this.embeddingChecks = {}
        this.collectionChecks = {}
        this.requestIds = { connection: {}, embedding: {}, collection: {} }
        this.requestId = Date.now()
        this.pending = false
        this.error = ''
        this.snapshot = this.buildSnapshot()
        scope.subscribe(() => {
          this.readCredentials()
          this.emit()
        })
        this.readCredentials()
      }

      buildSnapshot() {
        const section = this.scope.getSnapshot().value ?? {}
        return {
          profiles: Array.isArray(section.profiles) ? section.profiles : [],
          activeProfileId: typeof section.activeProfileId === 'string' ? section.activeProfileId : '',
          embeddingProfiles: Array.isArray(section.embeddingProfiles) ? section.embeddingProfiles : [],
          retrievalBindings: Array.isArray(section.retrievalBindings) ? section.retrievalBindings : [],
          retrievalPolicies: Array.isArray(section.retrievalPolicies) ? section.retrievalPolicies : [],
          credentials: this.credentials,
          checks: this.checks,
          embeddingChecks: this.embeddingChecks,
          collectionChecks: this.collectionChecks,
          pending: this.pending,
          error: this.error,
        }
      }

      getSnapshot = () => this.snapshot

      subscribe = (listener) => {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
      }

      emit() {
        this.snapshot = this.buildSnapshot()
        for (const listener of this.listeners) listener()
      }

      nextRequestId() {
        this.requestId += 1
        return this.requestId
      }

      async readCredentials(additionalRefs = []) {
        const refs = [...new Set([
          ...this.getSnapshot().profiles.map((profile) => profile.credentialRef),
          ...this.getSnapshot().embeddingProfiles.map((profile) => profile.credentialRef),
          ...additionalRefs,
        ].filter(Boolean))]
        if (!refs.length) {
          this.credentials = {}
          this.emit()
          return
        }
        try {
          const response = await this.credentialsApi.describe(refs)
          if (!response.ok) return
          const rows = response.value ?? {}
          this.credentials = Object.fromEntries(refs.map((ref) => [ref, {
            configured: rows[ref]?.configured === true,
            writable: rows[ref]?.writable !== false,
            source: rows[ref]?.source,
          }]))
          this.emit()
        } catch {
          // A status read must not clear configuration or expose provider errors.
        }
      }

      async writeField(field, value) {
        const accepted = await this.scope.set(field, value)
        if (!accepted) throw new Error('DSH rejected the Milvus settings update.')
      }

      async run(work) {
        this.error = ''
        this.pending = true
        this.emit()
        try {
          return await work()
        } catch (error) {
          this.error = error instanceof Error ? error.message : 'Could not update Milvus settings.'
          this.emit()
          return undefined
        } finally {
          this.pending = false
          this.emit()
        }
      }

      async saveProfile(draft, originalId) {
        const current = this.getSnapshot()
        const existing = current.profiles.find((item) => item.id === originalId)
        const identity = existing
          ? { id: existing.id, name: existing.name }
          : nextIdentity(draft.kind, current.profiles)
        const profile = {
          ...identity,
          kind: draft.kind,
          endpoint: String(draft.endpoint).trim(),
          ...(String(draft.database ?? '').trim() ? { database: String(draft.database).trim() } : {}),
          ...(draft.credentialRef?.trim() ? { credentialRef: draft.credentialRef.trim() } : {}),
        }
        if (profile.kind === 'zilliz-cloud' && !profile.credentialRef) profile.credentialRef = credentialRefFor(profile.id)
        return this.run(async () => {
          const profiles = existing
            ? current.profiles.map((item) => item.id === originalId ? profile : item)
            : [...current.profiles, profile]
          await this.writeField('profiles', profiles)
          if (!current.activeProfileId) await this.writeField('activeProfileId', profile.id)
          return profile
        })
      }

      selectProfile(id) {
        return this.run(() => this.writeField('activeProfileId', id))
      }

      removeProfile(id) {
        return this.run(async () => {
          const current = this.getSnapshot()
          const profiles = current.profiles.filter((profile) => profile.id !== id)
          const retrievalBindings = current.retrievalBindings.filter((binding) => binding.milvusProfileId !== id)
          const retrievalPolicies = current.retrievalPolicies.filter((policy) => policy.milvusProfileId !== id)
          const nextActive = current.activeProfileId === id ? (profiles[0]?.id ?? '') : current.activeProfileId
          if (retrievalBindings.length !== current.retrievalBindings.length) await this.writeField('retrievalBindings', retrievalBindings)
          if (retrievalPolicies.length !== current.retrievalPolicies.length) await this.writeField('retrievalPolicies', retrievalPolicies)
          if (nextActive !== current.activeProfileId) await this.writeField('activeProfileId', nextActive)
          await this.writeField('profiles', profiles)
        })
      }

      async saveEmbeddingProfile(draft, originalId) {
        const current = this.getSnapshot()
        const existing = current.embeddingProfiles.find((item) => item.id === originalId)
        const identity = existing
          ? { id: existing.id, name: existing.name }
          : nextEmbeddingIdentity(draft.provider, current.embeddingProfiles)
        const profile = {
          ...identity,
          provider: draft.provider,
          model: String(draft.model).trim(),
          credentialRef: String(draft.credentialRef || embeddingCredentialRefFor(draft.provider, identity.id)).trim(),
        }
        return this.run(async () => {
          const embeddingProfiles = existing
            ? current.embeddingProfiles.map((item) => item.id === originalId ? profile : item)
            : [...current.embeddingProfiles, profile]
          await this.writeField('embeddingProfiles', embeddingProfiles)
          return profile
        })
      }

      removeEmbeddingProfile(id) {
        return this.run(async () => {
          const current = this.getSnapshot()
          const retrievalBindings = current.retrievalBindings.filter((binding) => binding.embeddingProfileId !== id)
          if (retrievalBindings.length !== current.retrievalBindings.length) await this.writeField('retrievalBindings', retrievalBindings)
          await this.writeField('embeddingProfiles', current.embeddingProfiles.filter((profile) => profile.id !== id))
        })
      }

      saveRetrievalBinding(draft, originalKey) {
        return this.run(async () => {
          const current = this.getSnapshot()
          const binding = {
            milvusProfileId: draft.milvusProfileId,
            collection: String(draft.collection).trim(),
            vectorField: String(draft.vectorField).trim(),
            embeddingProfileId: draft.embeddingProfileId,
          }
          const retrievalBindings = originalKey
            ? current.retrievalBindings.map((item) => bindingKey(item) === originalKey ? binding : item)
            : [...current.retrievalBindings, binding]
          await this.writeField('retrievalBindings', retrievalBindings)
          return binding
        })
      }

      removeRetrievalBinding(key) {
        return this.run(async () => {
          const current = this.getSnapshot()
          await this.writeField('retrievalBindings', current.retrievalBindings.filter((binding) => bindingKey(binding) !== key))
        })
      }

      saveRetrievalPolicy(draft, originalKey) {
        return this.run(async () => {
          const current = this.getSnapshot()
          const existing = current.retrievalPolicies.find((item) => policyKey(item) === originalKey)
          const route = {
            milvusProfileId: draft.milvusProfileId,
            collection: String(draft.collection).trim(),
            textField: String(draft.textField).trim(),
            sparseField: String(draft.sparseField).trim(),
          }
          const routeUnchanged = existing
            && existing.milvusProfileId === route.milvusProfileId
            && existing.collection === route.collection
            && existing.textField === route.textField
            && existing.sparseField === route.sparseField
          const rerank = draft.rerank.strategy === 'weighted'
            ? {
                strategy: 'weighted',
                denseWeight: Number(draft.rerank.denseWeight),
                bm25Weight: Number(draft.rerank.bm25Weight),
              }
            : { strategy: 'rrf', k: Number(draft.rerank.k) }
          const policy = {
            ...route,
            ...(draft.schemaFingerprint
              ? { schemaFingerprint: draft.schemaFingerprint }
              : routeUnchanged && existing.schemaFingerprint
                ? { schemaFingerprint: existing.schemaFingerprint }
                : {}),
            rerank,
          }
          const retrievalPolicies = originalKey
            ? current.retrievalPolicies.map((item) => policyKey(item) === originalKey ? policy : item)
            : [...current.retrievalPolicies, policy]
          await this.writeField('retrievalPolicies', retrievalPolicies)
          return policy
        })
      }

      removeRetrievalPolicy(key) {
        return this.run(async () => {
          const current = this.getSnapshot()
          await this.writeField('retrievalPolicies', current.retrievalPolicies.filter((policy) => policyKey(policy) !== key))
        })
      }

      writeCredential(profile, value) {
        if (!profile.credentialRef || !value) return Promise.resolve(false)
        return this.run(async () => {
          const response = await this.credentialsApi.set(profile.credentialRef, value)
          if (!response.ok) throw new Error(response.error.message)
          await this.readCredentials([profile.credentialRef])
          return this.credentials[profile.credentialRef]?.configured === true
        })
      }

      configureSemantic({ milvusProfileId, collection, vectorField, embeddingProfileId, provider, model, apiKey }) {
        return this.run(async () => {
          const current = this.getSnapshot()
          let embeddingProfile = current.embeddingProfiles.find((item) => item.id === embeddingProfileId)
          if (!embeddingProfile) {
            const identity = nextEmbeddingIdentity(provider, current.embeddingProfiles)
            embeddingProfile = {
              ...identity,
              provider,
              model,
              credentialRef: embeddingCredentialRefFor(provider, identity.id),
            }
          }
          const credential = current.credentials[embeddingProfile.credentialRef]
          if (!credential?.configured && !apiKey) throw new Error('Enter an API key to enable semantic search.')
          if (apiKey) {
            const response = await this.credentialsApi.set(embeddingProfile.credentialRef, apiKey)
            if (!response.ok) throw new Error(response.error.message)
          }

          if (!current.embeddingProfiles.some((item) => item.id === embeddingProfile.id)) {
            await this.writeField('embeddingProfiles', [...current.embeddingProfiles, embeddingProfile])
          }
          const binding = { milvusProfileId, collection, vectorField, embeddingProfileId: embeddingProfile.id }
          const retrievalBindings = [
            ...current.retrievalBindings.filter((item) => item.milvusProfileId !== milvusProfileId || item.collection !== collection),
            binding,
          ]
          await this.writeField('retrievalBindings', retrievalBindings)
          await this.readCredentials([embeddingProfile.credentialRef])
          return { embeddingProfile, binding }
        })
      }

      requestCheck(profile) {
        return this.run(async () => {
          const requestId = this.nextRequestId()
          this.requestIds.connection[profile.id] = requestId
          const result = await this.statusApi.call('connection-check', { profileId: profile.id, requestId })
          if (this.requestIds.connection[profile.id] !== requestId) return result
          this.checks = { ...this.checks, [profile.id]: result }
          this.emit()
          return result
        })
      }

      requestEmbeddingCheck(profile) {
        return this.run(async () => {
          const requestId = this.nextRequestId()
          this.requestIds.embedding[profile.id] = requestId
          const result = await this.statusApi.call('embedding-check', { profileId: profile.id, requestId })
          if (this.requestIds.embedding[profile.id] !== requestId) return result
          this.embeddingChecks = { ...this.embeddingChecks, [profile.id]: result }
          this.emit()
          return result
        })
      }

      requestCollectionDiscovery(profile, collection) {
        return this.run(async () => {
          const requestId = this.nextRequestId()
          this.requestIds.collection[profile.id] = requestId
          const result = await this.statusApi.call('collection-check', {
            profileId: profile.id,
            ...(collection ? { collection } : {}),
            requestId,
          })
          if (this.requestIds.collection[profile.id] !== requestId) return result
          this.collectionChecks = { ...this.collectionChecks, [profile.id]: result }
          this.emit()
          return result
        })
      }

      refreshCredential(ref) {
        const state = this.getSnapshot()
        if ([...state.profiles, ...state.embeddingProfiles].some((profile) => profile.credentialRef === ref)) this.readCredentials()
      }
    }

    function Field({ label, hint, children }) {
      return h('label', { className: 'dsh-milvus-field' }, [
        h('span', { className: 'dsh-milvus-label', key: 'label' }, label),
        children,
        hint ? h('span', { className: 'dsh-milvus-hint', key: 'hint' }, hint) : null,
      ])
    }

    function StatusPill({ state, children }) {
      return h('span', { className: 'dsh-milvus-pill', 'data-state': state }, children)
    }

    function CapabilityRow({ state, title, detail, action }) {
      const symbol = state === 'ready' ? '✓' : state === 'ambiguous' ? '!' : '○'
      return h('div', { className: 'dsh-milvus-capability', 'data-state': state }, [
        h('span', { className: 'dsh-milvus-capability-icon', key: 'icon' }, symbol),
        h('div', { className: 'dsh-milvus-capability-copy', key: 'copy' }, [
          h('strong', { key: 'title' }, title),
          h('span', { key: 'detail' }, detail),
        ]),
        action ? h('div', { className: 'dsh-milvus-capability-action', key: 'action' }, action) : null,
      ])
    }

    function MilvusSettingsCard({ controller }) {
      const state = React.useSyncExternalStore(controller.subscribe, controller.getSnapshot)
      const initialProfileId = state.activeProfileId || state.profiles[0]?.id || ''
      const [selectedId, setSelectedId] = React.useState(initialProfileId)
      const selected = state.profiles.find((profile) => profile.id === selectedId)
      const [editingConnection, setEditingConnection] = React.useState(!selected)
      const [draft, setDraft] = React.useState(() => draftOf(selected, state.profiles))
      const [token, setToken] = React.useState('')
      const [selectedCollection, setSelectedCollection] = React.useState('')
      const [showSemantic, setShowSemantic] = React.useState(false)
      const [embeddingChoice, setEmbeddingChoice] = React.useState('new:openai')
      const [embeddingModel, setEmbeddingModel] = React.useState(embeddingDefaults.openai.model)
      const [apiKey, setApiKey] = React.useState('')
      const [vectorField, setVectorField] = React.useState('')
      const [routeKey, setRouteKey] = React.useState('')
      const [rerank, setRerank] = React.useState({ strategy: 'rrf', k: 60 })

      const connectionCheck = selected ? state.checks[selected.id] : undefined
      const collectionCheck = selected ? state.collectionChecks[selected.id] : undefined
      const inspection = collectionCheck?.requestedCollection === selectedCollection
        && collectionCheck.collection?.name === selectedCollection
        ? collectionCheck.collection
        : undefined
      const vectorFields = inspection?.fields.filter((field) => /^floatvector$/i.test(field.dataType)) ?? []
      const bm25Routes = inspection?.retrievalSchema.bm25Routes ?? []
      const bindings = selected && selectedCollection
        ? state.retrievalBindings.filter((binding) => binding.milvusProfileId === selected.id && binding.collection === selectedCollection)
        : []
      const binding = bindings.length === 1 ? bindings[0] : undefined
      const boundEmbedding = binding
        ? state.embeddingProfiles.find((profile) => profile.id === binding.embeddingProfileId)
        : undefined
      const boundCredential = boundEmbedding ? state.credentials[boundEmbedding.credentialRef] : undefined
      const boundVectorField = binding ? vectorFields.find((field) => field.name === binding.vectorField) : undefined
      const denseStructurallyReady = inspection?.capabilities.dense.state === 'ready'
      const denseDimensionCompatible = Boolean(boundEmbedding && embeddingSupportsDimension(boundEmbedding.model, boundVectorField?.dimension))
      const denseReady = denseStructurallyReady && denseDimensionCompatible && boundCredential?.configured === true
      const bm25Ready = inspection?.capabilities.bm25.state === 'ready'
      const hybridReady = denseReady && bm25Ready
      const currentPolicy = selected && selectedCollection
        ? state.retrievalPolicies.find((policy) => policy.milvusProfileId === selected.id && policy.collection === selectedCollection)
        : undefined
      const semanticProfile = embeddingChoice.startsWith('new:')
        ? undefined
        : state.embeddingProfiles.find((profile) => profile.id === embeddingChoice)
      const semanticProvider = semanticProfile?.provider ?? embeddingChoice.slice(4)
      const semanticModels = embeddingModelsFor(semanticProvider)
      const semanticModel = semanticProfile?.model ?? embeddingModel
      const semanticCredential = semanticProfile ? state.credentials[semanticProfile.credentialRef] : undefined
      const semanticKeyRequired = semanticProfile ? semanticCredential?.configured !== true : true
      const selectedVectorField = vectorFields.find((field) => field.name === vectorField)
      const semanticDimensionCompatible = embeddingSupportsDimension(semanticModel, selectedVectorField?.dimension)
      const chosenRoute = bm25Routes.find((route) => `${route.inputField}\u0000${route.outputField}` === routeKey)
      const rerankValid = rerank.strategy === 'rrf'
        ? Number.isFinite(Number(rerank.k)) && Number(rerank.k) > 0 && Number(rerank.k) < 16_384
        : [rerank.denseWeight, rerank.bm25Weight].every((weight) => Number.isFinite(Number(weight)) && Number(weight) >= 0 && Number(weight) <= 1)
          && !(Number(rerank.denseWeight) === 0 && Number(rerank.bm25Weight) === 0)

      React.useEffect(() => {
        setSelectedCollection('')
        setShowSemantic(false)
        if (selected && !editingConnection) controller.requestCollectionDiscovery(selected)
      }, [selectedId, editingConnection])

      React.useEffect(() => {
        if (!inspection) return
        const policyRoute = currentPolicy
          ? bm25Routes.find((route) => route.inputField === currentPolicy.textField && route.outputField === currentPolicy.sparseField)
          : undefined
        const route = policyRoute ?? bm25Routes[0]
        setRouteKey(route ? `${route.inputField}\u0000${route.outputField}` : '')
        setRerank(currentPolicy?.rerank?.strategy === 'weighted'
          ? {
              strategy: 'weighted',
              denseWeight: currentPolicy.rerank.denseWeight,
              bm25Weight: currentPolicy.rerank.bm25Weight,
            }
          : { strategy: 'rrf', k: currentPolicy?.rerank?.k ?? 60 })
      }, [inspection?.name, inspection?.retrievalSchema.schemaFingerprint, currentPolicy])

      const updateDraft = (field, value) => setDraft((previous) => ({ ...previous, [field]: value }))
      const chooseConnection = (id) => {
        const profile = state.profiles.find((item) => item.id === id)
        setSelectedId(id)
        setDraft(draftOf(profile, state.profiles))
        setToken('')
      }
      const changeKind = (kind) => setDraft(emptyDraft(kind, state.profiles))
      const openSemantic = () => {
        if (boundEmbedding) {
          setEmbeddingChoice(boundEmbedding.id)
          setEmbeddingModel(boundEmbedding.model)
          setVectorField(binding.vectorField)
        } else {
          setEmbeddingChoice('new:openai')
          setEmbeddingModel(embeddingDefaults.openai.model)
          setVectorField(vectorFields.find((field) => embeddingSupportsDimension(embeddingDefaults.openai.model, field.dimension))?.name ?? '')
        }
        setApiKey('')
        setShowSemantic(true)
      }
      const chooseEmbedding = (value) => {
        setEmbeddingChoice(value)
        const profile = state.embeddingProfiles.find((item) => item.id === value)
        const provider = profile?.provider ?? value.slice(4)
        const model = profile?.model ?? embeddingDefaults[provider].model
        setEmbeddingModel(model)
        setVectorField((current) => {
          const currentField = vectorFields.find((field) => field.name === current)
          return embeddingSupportsDimension(model, currentField?.dimension)
            ? current
            : vectorFields.find((field) => embeddingSupportsDimension(model, field.dimension))?.name ?? ''
        })
        setApiKey('')
      }

      const connectionSummary = selected && !editingConnection
        ? h('section', { className: 'dsh-milvus-section', key: 'connection' }, [
            h('div', { className: 'dsh-milvus-heading-row', key: 'heading' }, [
              h('h4', { key: 'title' }, '连接'),
              h(StatusPill, { state: connectionCheck?.state ?? 'idle', key: 'pill' }, connectionCheck?.state === 'ready' ? '已连接' : connectionCheck?.state === 'blocked' ? '需要处理' : '未测试'),
            ]),
            h('div', { className: 'dsh-milvus-summary', key: 'summary' }, [
              h('strong', { key: 'name' }, selected.name),
              h('span', { key: 'endpoint' }, selected.endpoint),
              h('span', { key: 'database' }, `数据库：${selected.database || 'default'}`),
            ]),
            connectionCheck ? h('p', { className: 'dsh-milvus-hint', key: 'check-message' }, connectionCheck.message) : null,
            h('div', { className: 'dsh-milvus-row dsh-milvus-actions', key: 'actions' }, [
              h('button', { type: 'button', disabled: state.pending, onClick: () => controller.requestCheck(selected), key: 'test' }, '测试连接'),
              h('button', { type: 'button', disabled: state.pending, onClick: () => { setDraft(draftOf(selected, state.profiles)); setEditingConnection(true) }, key: 'change' }, '更换连接'),
              state.activeProfileId !== selected.id
                ? h('button', { type: 'button', disabled: state.pending, onClick: () => controller.selectProfile(selected.id), key: 'active' }, '设为新会话默认')
                : null,
            ]),
          ])
        : h('section', { className: 'dsh-milvus-section', key: 'connection-form' }, [
            h('h4', { key: 'title' }, '连接'),
            state.profiles.length ? h(Field, { label: '已保存的连接', key: 'saved' }, h('select', { value: selectedId, disabled: state.pending, onChange: (event) => chooseConnection(event.target.value) }, [
              h('option', { value: '', key: 'new' }, '添加另一个连接'),
              ...state.profiles.map((profile) => h('option', { value: profile.id, key: profile.id }, profile.name)),
            ])) : null,
            h('div', { className: 'dsh-milvus-grid', key: 'grid' }, [
              h(Field, { label: '部署类型', key: 'kind' }, h('select', { value: draft.kind, disabled: state.pending || Boolean(selected), onChange: (event) => changeKind(event.target.value) }, [
                h('option', { value: 'local', key: 'local' }, '本地 Milvus Standalone'),
                h('option', { value: 'zilliz-cloud', key: 'cloud' }, 'Zilliz Cloud'),
              ])),
              h(Field, { label: '数据库（可选）', key: 'database' }, h('input', { value: draft.database, disabled: state.pending, onChange: (event) => updateDraft('database', event.target.value) })),
            ]),
            h(Field, { label: '服务地址', hint: draft.kind === 'zilliz-cloud' ? 'Zilliz Cloud requires HTTPS.' : 'Example: http://127.0.0.1:19530', key: 'endpoint' }, h('input', { value: draft.endpoint, disabled: state.pending, onChange: (event) => updateDraft('endpoint', event.target.value) })),
            draft.kind === 'local' && !draft.credentialRef
              ? h('button', { type: 'button', className: 'dsh-milvus-link-button', disabled: state.pending, onClick: () => updateDraft('credentialRef', credentialRefFor(draft.id || 'local')), key: 'auth' }, '添加可选鉴权')
              : null,
            draft.credentialRef ? h(Field, { label: 'Milvus 令牌', hint: 'Saved only in dsh Credentials. Existing values are never displayed.', key: 'token' }, h('input', { type: 'password', autoComplete: 'new-password', value: token, disabled: state.pending, onChange: (event) => setToken(event.target.value) })) : null,
            h('div', { className: 'dsh-milvus-row dsh-milvus-actions', key: 'actions' }, [
              h('button', { type: 'button', disabled: state.pending || !draft.endpoint.trim() || (!selected && Boolean(draft.credentialRef) && !token), onClick: async () => {
                if (!selected && draft.credentialRef && !await controller.writeCredential(draft, token)) return
                const saved = await controller.saveProfile(draft, selected?.id)
                if (!saved) return
                if (selected && token) await controller.writeCredential(saved, token)
                setSelectedId(saved.id)
                setToken('')
                setEditingConnection(false)
              }, key: 'save' }, selected ? '保存连接' : 'Connect Milvus'),
              selected ? h('button', { type: 'button', disabled: state.pending, onClick: () => setEditingConnection(false), key: 'cancel' }, '取消') : null,
            ]),
          ])

      const collectionSection = selected && !editingConnection
        ? h('section', { className: 'dsh-milvus-section', key: 'collection' }, [
            h('div', { className: 'dsh-milvus-heading-row', key: 'heading' }, [
              h('h4', { key: 'title' }, '集合'),
              collectionCheck ? h(StatusPill, { state: collectionCheck.state, key: 'pill' }, collectionCheck.state === 'ready'
                ? collectionCheck.requestedCollection ? '已由 DSH 检查' : '集合已加载'
                : '无法检查') : null,
            ]),
            h('p', { className: 'dsh-milvus-hint', key: 'hint' }, '选择一个集合即可看到当前可用的检索能力。字段与检索路由都来自它的 Milvus schema。'),
            h('div', { className: 'dsh-milvus-row', key: 'chooser' }, [
              h('select', { className: 'dsh-milvus-grow', value: selectedCollection, disabled: state.pending || !collectionCheck?.collections?.length, onChange: (event) => {
                const name = event.target.value
                setSelectedCollection(name)
                setShowSemantic(false)
                if (name) controller.requestCollectionDiscovery(selected, name)
              }, key: 'select' }, [
                h('option', { value: '', key: 'none' }, collectionCheck ? '选择一个集合' : '正在加载集合…'),
                ...(collectionCheck?.collections ?? []).map((name) => h('option', { value: name, key: name }, name)),
              ]),
              h('button', { type: 'button', disabled: state.pending, onClick: () => controller.requestCollectionDiscovery(selected, selectedCollection || undefined), key: 'refresh' }, selectedCollection ? '重新检查' : '刷新'),
            ]),
            collectionCheck ? h('p', { className: `dsh-milvus-hint${collectionCheck.state === 'blocked' ? ' dsh-milvus-error' : ''}`, key: 'status' }, collectionCheck.message) : null,
          ])
        : null

      const semanticSetup = showSemantic && inspection
        ? h('div', { className: 'dsh-milvus-subpanel', key: 'semantic-setup' }, [
            h('div', { className: 'dsh-milvus-heading-row', key: 'heading' }, [
              h('div', { key: 'copy' }, [
                h('strong', { key: 'title' }, denseReady ? '修改语义检索' : '启用语义检索'),
                h('p', { className: 'dsh-milvus-hint', key: 'hint' }, '查询文本在宿主侧完成向量化，生成的向量只存在内存中并发给 Milvus。'),
              ]),
              h('button', { type: 'button', disabled: state.pending, onClick: () => setShowSemantic(false), key: 'close' }, '关闭'),
            ]),
            h('div', { className: 'dsh-milvus-grid', key: 'provider-row' }, [
              h(Field, { label: '向量模型提供方', key: 'provider' }, h('select', { value: embeddingChoice, disabled: state.pending, onChange: (event) => chooseEmbedding(event.target.value) }, [
                ...Object.entries(embeddingProviders).map(([provider, definition]) => h('option', { value: `new:${provider}`, key: `new-${provider}` }, `新建 ${definition.label} 提供方`)),
                ...state.embeddingProfiles.map((profile) => h('option', { value: profile.id, key: profile.id }, `使用 ${profile.name} · ${profile.model}`)),
              ])),
              h(Field, { label: '模型', key: 'model' }, h('select', { value: semanticModel, disabled: state.pending || Boolean(semanticProfile), onChange: (event) => {
                const model = event.target.value
                setEmbeddingModel(model)
                setVectorField((current) => {
                  const currentField = vectorFields.find((field) => field.name === current)
                  return embeddingSupportsDimension(model, currentField?.dimension)
                    ? current
                    : vectorFields.find((field) => embeddingSupportsDimension(model, field.dimension))?.name ?? ''
                })
              } }, semanticModels.map((model) => h('option', { value: model, key: model }, model)))),
            ]),
            h('div', { className: 'dsh-milvus-grid', key: 'binding-row' }, [
              h(Field, { label: `${embeddingProviderLabel(semanticProvider)} API Key`, hint: semanticProfile && !semanticKeyRequired ? '已配置过，留空则保持不变。' : '必填，只保存在 dsh 凭据中。', key: 'key' }, h('input', { type: 'password', autoComplete: 'new-password', value: apiKey, disabled: state.pending || semanticCredential?.writable === false, onChange: (event) => setApiKey(event.target.value) })),
              h(Field, { label: '向量字段', hint: '只能选择该模型支持的目标维度；此外该字段中已有的向量必须由同一个模型生成。', key: 'vector' }, h('select', { value: vectorField, disabled: state.pending || !vectorFields.length, onChange: (event) => setVectorField(event.target.value) }, [
                h('option', { value: '', key: 'none' }, vectorFields.length ? '选择一个兼容的 FloatVector 字段' : '未找到 FloatVector 字段'),
                ...vectorFields.map((field) => h('option', { value: field.name, key: field.name, disabled: !embeddingSupportsDimension(semanticModel, field.dimension) }, `${field.name}${field.dimension ? ` · ${field.dimension} dimensions` : ''}${embeddingSupportsDimension(semanticModel, field.dimension) ? '' : ' · incompatible'}`)),
              ])),
            ]),
            !vectorFields.length ? h('p', { className: 'dsh-milvus-error', key: 'no-vector' }, '这个集合没有 FloatVector 字段，无法在此启用语义检索。') : null,
            vectorField && !semanticDimensionCompatible ? h('p', { className: 'dsh-milvus-error', key: 'dimension' }, '所选模型无法产出该字段的维度，请换一个兼容的模型或字段。') : null,
            h('div', { className: 'dsh-milvus-row dsh-milvus-actions', key: 'actions' }, [
              h('button', { type: 'button', disabled: state.pending || !vectorField || !semanticDimensionCompatible || (semanticKeyRequired && !apiKey), onClick: async () => {
                const result = await controller.configureSemantic({
                  milvusProfileId: selected.id,
                  collection: selectedCollection,
                  vectorField,
                  embeddingProfileId: semanticProfile?.id,
                  provider: semanticProvider,
                  model: semanticModel,
                  apiKey,
                })
                if (!result) return
                setApiKey('')
                setShowSemantic(false)
                controller.requestCollectionDiscovery(selected, selectedCollection)
              }, key: 'save' }, denseReady ? '保存语义设置' : '启用语义检索'),
              semanticProfile ? h('button', { type: 'button', disabled: state.pending || semanticKeyRequired, onClick: () => controller.requestEmbeddingCheck(semanticProfile), key: 'test' }, '测试提供方') : null,
            ]),
            semanticProfile && state.embeddingChecks[semanticProfile.id]
              ? h('p', { className: 'dsh-milvus-hint', key: 'provider-status' }, state.embeddingChecks[semanticProfile.id].message)
              : null,
          ])
        : null

      const capabilitiesSection = inspection
        ? h('section', { className: 'dsh-milvus-section', key: 'capabilities' }, [
            h('h4', { key: 'title' }, '检索能力'),
            h('div', { className: 'dsh-milvus-capabilities', key: 'rows' }, [
              h(CapabilityRow, { state: 'ready', title: '标量查询', detail: '可用 · 支持过滤并返回标量字段', key: 'scalar' }),
              h(CapabilityRow, {
                state: inspection.capabilities.bm25.state,
                title: 'BM25 检索',
                detail: bm25Ready
                  ? `${inspection.capabilities.bm25.routes[0].inputField} → ${inspection.capabilities.bm25.routes[0].outputField}`
                  : inspection.capabilities.bm25.state === 'ambiguous'
                    ? '请在「高级设置」中选定一个有效路由'
                    : '没有可用的 Milvus BM25 路由',
                key: 'bm25',
              }),
              h(CapabilityRow, {
                state: denseReady ? 'ready' : inspection.capabilities.dense.state === 'ambiguous' ? 'ambiguous' : 'blocked',
                title: '语义检索',
                detail: denseReady
                  ? `${boundEmbedding.model} → ${binding.vectorField}`
                  : denseStructurallyReady && !denseDimensionCompatible
                    ? `Configured model cannot produce ${boundVectorField?.dimension ?? 'this field'} dimensions`
                  : denseStructurallyReady
                    ? '需要向量模型的 API Key'
                    : '添加向量模型提供方并完成字段映射',
                action: h('button', { type: 'button', disabled: state.pending || !vectorFields.length, onClick: openSemantic }, denseReady ? '修改' : '启用'),
                key: 'dense',
              }),
              h(CapabilityRow, {
                state: hybridReady ? 'ready' : 'blocked',
                title: '混合检索',
                detail: hybridReady
                  ? `${bm25Ready ? 'BM25' : ''} + semantic · ${currentPolicy?.rerank?.strategy === 'weighted' ? 'Weighted' : `RRF (k=${currentPolicy?.rerank?.k ?? 60})`}`
                  : !bm25Ready
                    ? '需要有效的 BM25 路由与语义检索'
                    : '请先启用语义检索',
                key: 'hybrid',
              }),
            ]),
            semanticSetup,
          ])
        : null

      const advanced = selected && !editingConnection
        ? h('details', { className: 'dsh-milvus-advanced', key: 'advanced' }, [
            h('summary', { key: 'summary' }, [
              h('strong', { key: 'title' }, '高级设置'),
              h('span', { key: 'hint' }, '字段映射、BM25 路由与混合排序'),
            ]),
            inspection ? h('div', { className: 'dsh-milvus-advanced-body', key: 'body' }, [
              h('div', { className: 'dsh-milvus-subsection', key: 'mapping' }, [
                h('h5', { key: 'title' }, '字段映射'),
                binding && boundEmbedding
                  ? h('div', { className: 'dsh-milvus-summary dsh-milvus-summary-inline', key: 'configured' }, [
                      h('span', { key: 'value' }, `${binding.vectorField} ← ${boundEmbedding.name} (${boundEmbedding.model})`),
                      h('button', { type: 'button', disabled: state.pending, onClick: async () => {
                        await controller.removeRetrievalBinding(bindingKey(binding))
                        controller.requestCollectionDiscovery(selected, selectedCollection)
                      }, key: 'remove' }, 'Remove mapping'),
                    ])
                  : h('p', { className: 'dsh-milvus-hint', key: 'empty' }, 'No semantic mapping for this collection.'),
              ]),
              h('div', { className: 'dsh-milvus-subsection', key: 'policy' }, [
                h('h5', { key: 'title' }, 'BM25 route and hybrid ranking'),
                bm25Routes.length ? h('div', { key: 'form' }, [
                  h(Field, { label: 'BM25 route', hint: bm25Routes.length === 1 ? 'The collection exposes one valid route; no override is normally needed.' : 'Choose which schema-proven route hybrid and text search should use.', key: 'route' }, h('select', { value: routeKey, disabled: state.pending, onChange: (event) => setRouteKey(event.target.value) }, bm25Routes.map((route) => h('option', { value: `${route.inputField}\u0000${route.outputField}`, key: `${route.inputField}\u0000${route.outputField}` }, `${route.inputField} → ${route.outputField}`)))),
                  h(Field, { label: 'Default hybrid ranking', key: 'strategy' }, h('select', { value: rerank.strategy, disabled: state.pending, onChange: (event) => setRerank(event.target.value === 'weighted' ? { strategy: 'weighted', denseWeight: 0.5, bm25Weight: 0.5 } : { strategy: 'rrf', k: 60 }) }, [
                    h('option', { value: 'rrf', key: 'rrf' }, 'RRF (recommended)'),
                    h('option', { value: 'weighted', key: 'weighted' }, 'Weighted'),
                  ])),
                  rerank.strategy === 'weighted'
                    ? h('div', { className: 'dsh-milvus-grid', key: 'weights' }, [
                        h(Field, { label: 'Semantic weight', key: 'dense' }, h('input', { type: 'number', min: 0, max: 1, step: 0.05, value: rerank.denseWeight, disabled: state.pending, onChange: (event) => setRerank((previous) => ({ ...previous, denseWeight: event.target.value })) })),
                        h(Field, { label: 'BM25 weight', key: 'bm25' }, h('input', { type: 'number', min: 0, max: 1, step: 0.05, value: rerank.bm25Weight, disabled: state.pending, onChange: (event) => setRerank((previous) => ({ ...previous, bm25Weight: event.target.value })) })),
                      ])
                    : h(Field, { label: 'RRF k', key: 'k' }, h('input', { type: 'number', min: 1, max: 16383, step: 1, value: rerank.k, disabled: state.pending, onChange: (event) => setRerank((previous) => ({ ...previous, k: event.target.value })) })),
                  h('div', { className: 'dsh-milvus-row dsh-milvus-actions', key: 'actions' }, [
                    h('button', { type: 'button', disabled: state.pending || !chosenRoute || !rerankValid, onClick: async () => {
                      const saved = await controller.saveRetrievalPolicy({
                        milvusProfileId: selected.id,
                        collection: selectedCollection,
                        textField: chosenRoute.inputField,
                        sparseField: chosenRoute.outputField,
                        schemaFingerprint: inspection.retrievalSchema.schemaFingerprint,
                        rerank,
                      }, currentPolicy ? policyKey(currentPolicy) : undefined)
                      if (saved) controller.requestCollectionDiscovery(selected, selectedCollection)
                    }, key: 'save' }, currentPolicy ? '保存高级默认' : '创建高级默认'),
                    currentPolicy ? h('button', { type: 'button', disabled: state.pending, onClick: async () => {
                      await controller.removeRetrievalPolicy(policyKey(currentPolicy))
                      controller.requestCollectionDiscovery(selected, selectedCollection)
                    }, key: 'remove' }, '恢复自动默认') : null,
                  ]),
                ]) : h('p', { className: 'dsh-milvus-hint', key: 'empty' }, '这个集合没有可用的 BM25 路由，因此没有路由或混合排序需要配置。'),
              ]),
            ]) : h('p', { className: 'dsh-milvus-hint dsh-milvus-advanced-empty', key: 'choose' }, '先选择并检查一个集合，才能配置该集合的专属设置。'),
            h('div', { className: 'dsh-milvus-subsection dsh-milvus-danger', key: 'connection' }, [
              h('h5', { key: 'title' }, '连接管理'),
              state.profiles.length > 1 ? h(Field, { label: '当前连接', key: 'switch' }, h('select', { value: selectedId, disabled: state.pending, onChange: (event) => chooseConnection(event.target.value) }, state.profiles.map((profile) => h('option', { value: profile.id, key: profile.id }, profile.name)))) : null,
              h('button', { type: 'button', disabled: state.pending, onClick: async () => {
                if (!(globalThis.confirm?.(`确定移除 ${selected.name} 及其集合映射吗？`) ?? true)) return
                await controller.removeProfile(selected.id)
                const nextId = controller.getSnapshot().activeProfileId || controller.getSnapshot().profiles[0]?.id || ''
                chooseConnection(nextId)
                setEditingConnection(!nextId)
              }, key: 'remove' }, '移除连接'),
            ]),
          ])
        : null

      return h('section', { className: 'dsh-milvus-card' }, [
        h('h3', { key: 'title' }, 'Milvus for DSH'),
        h('p', { className: 'dsh-milvus-intro', key: 'intro' }, '连接 Milvus、选择集合，DSH 会显示当前已经可用的检索能力。语义检索的配置只在你启用它时出现。'),
        state.error ? h('p', { role: 'alert', className: 'dsh-milvus-error', key: 'error' }, state.error) : null,
        connectionSummary,
        collectionSection,
        capabilitiesSection,
        advanced,
      ])
    }

    function installStyles(ctx) {
      if (typeof document === 'undefined') return
      ctx.effect(() => {
        const tag = document.createElement('style')
        tag.dataset.plugin = 'dsh-milvus-cn-improve'
        tag.textContent = '.dsh-milvus-card{list-style:none;border:1px solid var(--dsw-alias-border-l2,#ccc);border-radius:10px;padding:18px}.dsh-milvus-card h3{margin:0}.dsh-milvus-card h4{margin:0}.dsh-milvus-card h5{font-size:13px;margin:0 0 8px}.dsh-milvus-intro,.dsh-milvus-hint{color:var(--dsw-alias-label-tertiary,#666);font-size:12px;line-height:1.5}.dsh-milvus-section{border-top:1px solid var(--dsw-alias-border-l2,#ddd);margin-top:18px;padding-top:16px}.dsh-milvus-heading-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.dsh-milvus-summary{display:flex;flex-direction:column;gap:3px;margin-top:10px;font-size:13px}.dsh-milvus-summary span{color:var(--dsw-alias-label-tertiary,#666)}.dsh-milvus-summary-inline{align-items:center;flex-direction:row;justify-content:space-between}.dsh-milvus-pill{border-radius:999px;background:var(--dsw-alias-bg-layer-2,#eee);font-size:11px;padding:3px 8px}.dsh-milvus-pill[data-state=ready]{background:#e7f7ed;color:#15703d}.dsh-milvus-pill[data-state=blocked]{background:#fdecec;color:#b42318}.dsh-milvus-field{display:flex;flex-direction:column;gap:5px;margin-top:12px}.dsh-milvus-label{font-size:13px;font-weight:600}.dsh-milvus-field input,.dsh-milvus-field select,.dsh-milvus-row>select{box-sizing:border-box;width:100%;padding:8px;border:1px solid var(--dsw-alias-border-l2,#aaa);border-radius:6px;background:transparent;color:inherit}.dsh-milvus-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px}.dsh-milvus-row{display:flex;gap:8px;align-items:center}.dsh-milvus-grow{flex:1}.dsh-milvus-actions{margin-top:14px;flex-wrap:wrap}.dsh-milvus-card button{padding:7px 10px}.dsh-milvus-link-button{margin-top:12px}.dsh-milvus-error{color:#b42318;font-size:13px}.dsh-milvus-capabilities{display:flex;flex-direction:column;margin-top:10px}.dsh-milvus-capability{display:grid;grid-template-columns:24px 1fr auto;align-items:center;gap:8px;border-top:1px solid var(--dsw-alias-border-l2,#eee);padding:11px 2px}.dsh-milvus-capability:first-child{border-top:0}.dsh-milvus-capability-icon{font-weight:700;text-align:center}.dsh-milvus-capability[data-state=ready] .dsh-milvus-capability-icon{color:#15703d}.dsh-milvus-capability[data-state=ambiguous] .dsh-milvus-capability-icon{color:#b25e09}.dsh-milvus-capability-copy{display:flex;flex-direction:column;font-size:13px}.dsh-milvus-capability-copy span{color:var(--dsw-alias-label-tertiary,#666);font-size:12px;margin-top:2px}.dsh-milvus-subpanel{border:1px solid var(--dsw-alias-border-l2,#ddd);border-radius:8px;margin-top:12px;padding:14px}.dsh-milvus-advanced{border-top:1px solid var(--dsw-alias-border-l2,#ddd);margin-top:18px;padding-top:14px}.dsh-milvus-advanced>summary{cursor:pointer;display:flex;flex-direction:column;font-size:13px;list-style-position:inside}.dsh-milvus-advanced>summary span{color:var(--dsw-alias-label-tertiary,#666);font-size:11px;font-weight:400;margin-top:2px}.dsh-milvus-advanced-body{margin-top:12px}.dsh-milvus-advanced-empty{margin:12px 0}.dsh-milvus-subsection{border-top:1px solid var(--dsw-alias-border-l2,#eee);padding-top:14px;margin-top:14px}.dsh-milvus-danger{margin-bottom:2px}@media(max-width:600px){.dsh-milvus-grid{grid-template-columns:1fr}.dsh-milvus-capability{grid-template-columns:22px 1fr}.dsh-milvus-capability-action{grid-column:2}.dsh-milvus-summary-inline{align-items:flex-start;flex-direction:column}}'
        document.head.appendChild(tag)
        return () => tag.remove()
      }, 'dsh-milvus: settings card styles')
    }

    return {
      name: 'dsh-milvus-cn-improve',
      inject: ['slots', 'remote', 'remote.credentials', 'configForms'],
      apply(ctx) {
        const statusApi = {
          async call(method, payload) {
            const httpResponse = await globalThis.fetch(STATUS_ROUTE, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ method, payload }),
            })
            if (!httpResponse.ok) throw new Error(`Milvus status request failed with HTTP ${httpResponse.status}.`)
            const response = await httpResponse.json()
            if (!response || typeof response !== 'object' || typeof response.ok !== 'boolean') {
              throw new Error('Milvus status request returned an invalid response.')
            }
            if (!response.ok) throw new Error(response.error?.message ?? 'Milvus status request failed.')
            return response.value
          },
        }
        const controller = new MilvusProfileController(
          ctx.configForms.get(SETTINGS_NAMESPACE),
          statusApi,
          ctx.remote.credentials,
        )
        installStyles(ctx)
        ctx.effect(() => ctx.remote.$on('credentials/updated', (ref) => controller.refreshCredential(ref)), 'dsh-milvus: credential status refresh')
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: 'dsh-milvus-cn-improve', inject: () => ({ controller }),
        }, MilvusSettingsCard))
      },
    }
  },
})
