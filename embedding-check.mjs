import { createEmbeddingProvider } from './embedding-provider.mjs'
import { embeddingProbeDimension } from './embedding-models.mjs'

const READY = '已连接到向量模型提供方。'
const UNAVAILABLE_CREDENTIAL = '配置的向量模型 API Key 不可用。'
const CONNECTION_FAILURE = '无法通过该向量模型配置的认证，或调用失败。'

/** Run one minimal host-side embedding request and return only safe status. */
export async function checkEmbeddingProfile(profile, {
  resolveCredential,
  providerFactory = createEmbeddingProvider,
  now = Date.now,
} = {}) {
  const checkedAt = now()
  const provider = providerFactory({ resolveCredential, now })
  const result = await provider.embedQuery({
    profile,
    text: 'DSH embedding connection check',
    dimensions: embeddingProbeDimension(profile),
  })
  if (result.kind === 'ready') {
    return {
      profileId: profile.id,
      checkedAt,
      state: 'ready',
      message: READY,
    }
  }
  if (result.reason === 'embedding_credential_unavailable') {
    return {
      profileId: profile.id,
      checkedAt,
      state: 'blocked',
      message: UNAVAILABLE_CREDENTIAL,
    }
  }
  return {
    profileId: profile.id,
    checkedAt,
    state: 'failed',
    message: CONNECTION_FAILURE,
  }
}
