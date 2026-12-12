/* Browser half of dsh-milvus-kb: a composer trigger that cites Milvus hits. */
globalThis.__ModuleLoader__.load({
  id: 'dsh-milvus-kb',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const ROUTE = '/api/dsh-milvus-kb.query'
    const PREVIEW_CHARS = 240

    // The trigger and the panel live in two different Slot cells, so their
    // shared state belongs to the module, not to either React tree.
    let state = {
      open: false,
      span: undefined,
      query: '',
      phase: 'idle',
      message: '',
      result: undefined,
      excluded: [],
      collections: [],
      collection: '',
      collectionsPhase: 'idle',
      collectionsMessage: '',
      attached: [],
      attachMessage: '',
      pending: false,
    }
    const listeners = new Set()
    const subscribe = (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
    const getState = () => state
    const patch = (next) => {
      state = { ...state, ...next }
      for (const listener of listeners) listener()
    }

    function installStyles(ctx) {
      if (typeof document === 'undefined') return
      ctx.effect(() => {
        const tag = document.createElement('style')
        tag.dataset.plugin = 'dsh-milvus-kb'
        tag.textContent = [
          '.dsh-kb-trigger{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2,#d8dae0);border-radius:999px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,inherit);font:inherit;font-size:12px;line-height:1;cursor:pointer;transition:background .15s,border-color .15s,color .15s}',
          '.dsh-kb-trigger:hover{background:var(--dsw-alias-bg-layer-2,#f2f3f5)}',
          '.dsh-kb-trigger[data-open=true]{border-color:var(--dsw-alias-border-l3,#c4c8d0);background:var(--dsw-alias-bg-layer-2,#f2f3f5)}',
          '.dsh-kb-trigger[data-attached=true]{border-color:#9ad2b0;background:#eefaf2;color:#166b3a}',
          '.dsh-kb-icon{flex:none;display:block}',
          '.dsh-kb-dot{width:6px;height:6px;border-radius:50%;background:#18a058;flex:none}',
          '.dsh-kb-panel{position:fixed;left:50%;transform:translateX(-50%);bottom:92px;width:min(680px,calc(100vw - 32px));max-height:min(64vh,560px);display:flex;flex-direction:column;gap:12px;padding:16px 18px;border:1px solid var(--dsw-alias-border-l2,#dcdfe5);border-radius:16px;background:var(--dsw-alias-bg-layer-1,#fff);color:inherit;box-shadow:0 18px 48px rgba(15,23,42,.16),0 2px 8px rgba(15,23,42,.06);z-index:60}',
          '.dsh-kb-title{display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:14px;font-weight:600}',
          '.dsh-kb-close{border:0;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f98);cursor:pointer;font:inherit;font-size:12px;padding:4px 6px;border-radius:6px}',
          '.dsh-kb-close:hover{background:var(--dsw-alias-bg-layer-2,#f2f3f5)}',
          '.dsh-kb-field{display:flex;flex-direction:column;gap:7px}',
          '.dsh-kb-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#4b5563)}',
          '.dsh-kb-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}',
          '.dsh-kb-row input,.dsh-kb-row select{flex:1;min-width:0;box-sizing:border-box;height:34px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2,#d0d4dc);border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:inherit;font:inherit;font-size:13px;outline:none}',
          '.dsh-kb-row input:focus,.dsh-kb-row select:focus{border-color:#7c8cff;box-shadow:0 0 0 3px rgba(124,140,255,.16)}',
          '.dsh-kb-button{height:34px;padding:0 14px;border:1px solid var(--dsw-alias-border-l2,#d0d4dc);border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:inherit;font:inherit;font-size:13px;cursor:pointer}',
          '.dsh-kb-button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2,#f2f3f5)}',
          '.dsh-kb-button:disabled{opacity:.45;cursor:not-allowed}',
          '.dsh-kb-primary{height:34px;padding:0 16px;border:1px solid #18a058;border-radius:9px;background:#18a058;color:#fff;font:inherit;font-size:13px;font-weight:600;cursor:pointer}',
          '.dsh-kb-primary:hover:not(:disabled){background:#159050}',
          '.dsh-kb-primary:disabled{opacity:.5;cursor:not-allowed}',
          '.dsh-kb-ghost{height:30px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-tertiary,#6b7280);font:inherit;font-size:12px;cursor:pointer}',
          '.dsh-kb-ghost:hover{background:var(--dsw-alias-bg-layer-2,#f2f3f5)}',
          '.dsh-kb-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:#eefaf2;color:#166b3a;font-size:12px;font-weight:600}',
          '.dsh-kb-chip-x{border:0;background:transparent;color:inherit;font:inherit;font-size:14px;line-height:1;padding:0 2px;cursor:pointer;opacity:.65}',
          '.dsh-kb-chip-x:hover:not(:disabled){opacity:1}',
          '.dsh-kb-chip-x:disabled{opacity:.3;cursor:not-allowed}',
          '.dsh-kb-divider{height:1px;background:var(--dsw-alias-border-l2,#eceef2);margin:2px 0}',
          '.dsh-kb-hint{color:var(--dsw-alias-label-tertiary,#6b7280);font-size:12px;line-height:1.6}',
          '.dsh-kb-error{color:#b42318;font-size:12px;line-height:1.5}',
          '.dsh-kb-list{display:flex;flex-direction:column;overflow:auto;border:1px solid var(--dsw-alias-border-l2,#eceef2);border-radius:10px}',
          '.dsh-kb-hit{display:flex;gap:8px;align-items:flex-start;padding:9px 10px;font-size:12px;line-height:1.6;border-top:1px solid var(--dsw-alias-border-l2,#eceef2);cursor:pointer}',
          '.dsh-kb-hit:first-child{border-top:0}',
          '.dsh-kb-hit:hover{background:var(--dsw-alias-bg-layer-2,#f7f8fa)}',
          '.dsh-kb-score{flex:none;font-variant-numeric:tabular-nums;font-weight:600;color:#166b3a;background:#eefaf2;border-radius:5px;padding:1px 6px;font-size:11px}',
          '.dsh-kb-actions{display:flex;justify-content:flex-end;gap:8px}',
        ].join('\n')
        document.head.appendChild(tag)
        return () => tag.remove()
      }, 'dsh-milvus-kb: styles')
    }

    function close() {
      patch({ open: false, phase: 'idle', message: '', result: undefined, excluded: [] })
    }

    async function search(query) {
      const clean = query.trim()
      if (!clean) return
      const collection = state.collection
      patch({ phase: 'loading', message: '', query })
      try {
        const response = await globalThis.fetch(ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ query: clean, ...(collection ? { collection } : {}) }),
        })
        const payload = await response.json().catch(() => undefined)
        if (!response.ok || !payload || typeof payload !== 'object') {
          throw new Error(`知识库请求失败（HTTP ${response.status}）`)
        }
        if (!payload.ok) throw new Error(payload.error?.message ?? '知识库检索失败')
        patch({ phase: 'done', result: payload.value, excluded: [] })
      } catch (error) {
        patch({ phase: 'error', message: error instanceof Error ? error.message : String(error) })
      }
    }

    async function loadCollections() {
      patch({ collectionsPhase: 'loading', collectionsMessage: '' })
      try {
        const response = await globalThis.fetch(ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'collections' }),
        })
        const payload = await response.json().catch(() => undefined)
        if (!response.ok || !payload || typeof payload !== 'object') {
          throw new Error(`知识库列表请求失败（HTTP ${response.status}）`)
        }
        if (!payload.ok) throw new Error(payload.error?.message ?? '无法列出 collection')
        const list = Array.isArray(payload.value?.collections) ? payload.value.collections : []
        const preferred = payload.value?.defaultCollection ?? ''
        // Only offer collections that are not attached yet, and prefer the
        // configured default while it is still available.
        const available = list.filter((name) => !state.attached.includes(name))
        patch({
          collections: list,
          collection: available.includes(preferred) ? preferred : (available[0] ?? ''),
          collectionsPhase: 'done',
          collectionsMessage: list.length ? '' : '这个 Milvus 实例里没有 collection。',
        })
      } catch (error) {
        patch({
          collectionsPhase: 'error',
          collectionsMessage: error instanceof Error ? error.message : String(error),
        })
      }
    }

    async function post(body) {
      const response = await globalThis.fetch(ROUTE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = await response.json().catch(() => undefined)
      if (!response.ok || !payload || typeof payload !== 'object') {
        throw new Error(`知识库请求失败（HTTP ${response.status}）`)
      }
      return payload
    }

    async function loadStatus(sessionId) {
      if (!sessionId) return
      try {
        const payload = await post({ action: 'status', sessionId })
        if (!payload.ok) return
        const attached = Array.isArray(payload.value?.attached)
          ? payload.value.attached.filter((name) => typeof name === 'string' && name)
          : []
        patch({ attached })
      } catch {
        // Status is advisory; attaching still works when this read fails.
      }
    }

    async function attach(sessionId, collection) {
      if (!sessionId || !collection) return
      const wasEmpty = state.attached.length === 0
      patch({ pending: true, attachMessage: '' })
      try {
        const payload = await post({ action: 'attach', sessionId, collection })
        if (!payload.ok) throw new Error(payload.error?.message ?? '挂载失败')
        const attached = Array.isArray(payload.value?.attached) ? payload.value.attached : [collection]
        // Move the dropdown on to the next collection that is still free.
        const available = state.collections.filter((name) => !attached.includes(name))
        patch({
          attached,
          pending: false,
          attachMessage: '',
          collection: available[0] ?? '',
          result: undefined,
          phase: 'idle',
          message: '',
        })
        // The first citation is confirmed by the green trigger and closes the
        // panel; further ones keep it open so several can be added in a row.
        if (wasEmpty) close()
      } catch (error) {
        patch({ pending: false, attachMessage: error instanceof Error ? error.message : String(error) })
      }
    }

    async function detach(sessionId, collection) {
      if (!sessionId) return
      patch({ pending: true, attachMessage: '' })
      try {
        const payload = await post({ action: 'detach', sessionId, ...(collection ? { collection } : {}) })
        if (!payload.ok) throw new Error(payload.error?.message ?? '取消挂载失败')
        const attached = Array.isArray(payload.value?.attached) ? payload.value.attached : []
        const available = state.collections.filter((name) => !attached.includes(name))
        patch({
          attached,
          pending: false,
          attachMessage: '',
          collection: available.includes(state.collection) ? state.collection : (available[0] ?? ''),
        })
        if (!attached.length) close()
      } catch (error) {
        patch({ pending: false, attachMessage: error instanceof Error ? error.message : String(error) })
      }
    }

    function buildCitationText(result, excluded) {
      const hits = (result?.hits ?? []).filter((_, index) => !excluded.includes(index))
      if (!hits.length) return ''
      const lines = [`【知识库引用 · ${result.collection}】检索词：${state.query}`, '']
      hits.forEach((hit, index) => {
        const score = Number.isFinite(hit.score) ? ` · BM25 ${hit.score.toFixed(2)}` : ''
        lines.push(`[${index + 1}]${score}`, String(hit.text ?? '').trim(), '')
      })
      lines.push('---', '以上片段来自本地 Milvus 知识库，请优先依据这些片段回答，并在引用处标注序号。')
      return lines.join('\n')
    }

    async function insert(text, span, inputActions) {
      if (!text) return
      try {
        if (typeof inputActions?.insertText === 'function') {
          const outcome = await inputActions.insertText(text, span)
          // The editor rejects an insertion whose captured revision went stale.
          if (outcome === false) throw new Error('stale')
          close()
          return
        }
        throw new Error('insertText-unavailable')
      } catch {
        try {
          await globalThis.navigator?.clipboard?.writeText(text)
          patch({ message: '输入框插入被拒绝（草稿已变更），引用内容已复制到剪贴板，可直接粘贴。' })
        } catch {
          patch({ message: '输入框插入被拒绝（草稿已变更），请重试。' })
        }
      }
    }

    function KbIcon() {
      return h('svg', {
        className: 'dsh-kb-icon',
        width: 14,
        height: 14,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      }, [
        h('ellipse', { cx: 12, cy: 5.5, rx: 6.5, ry: 2.8, key: 'top' }),
        h('path', { d: 'M5.5 5.5v6c0 1.55 2.91 2.8 6.5 2.8s6.5-1.25 6.5-2.8v-6', key: 'mid' }),
        h('path', { d: 'M5.5 11.5v6c0 1.55 2.91 2.8 6.5 2.8s6.5-1.25 6.5-2.8v-6', key: 'bottom' }),
      ])
    }

    function KbTrigger({ inputActions }) {
      const current = React.useSyncExternalStore(subscribe, getState)
      return h('button', {
        type: 'button',
        className: 'dsh-kb-trigger',
        'data-open': String(current.open),
        'data-attached': String(current.attached.length > 0),
        title: current.attached.length
          ? `已引用 ${current.attached.length} 个知识库：${current.attached.join('、')}`
          : '引用 Milvus 知识库',
        onClick: () => {
          if (current.open) {
            close()
            return
          }
          const span = typeof inputActions?.captureInsertion === 'function'
            ? inputActions.captureInsertion()
            : undefined
          patch({ open: true, span, phase: 'idle', message: '', query: '', result: undefined, excluded: [] })
          loadCollections()
        },
      }, [
        h(KbIcon, { key: 'icon' }),
        h('span', { key: 'label' }, '知识库'),
        current.attached.length ? h('span', { className: 'dsh-kb-dot', key: 'dot' }) : null,
        current.attached.length > 1
          ? h('span', { key: 'count', style: { fontSize: '11px', fontWeight: '600' } }, String(current.attached.length))
          : null,
      ])
    }

    function KbPanel({ inputActions, sessionId }) {
      const current = React.useSyncExternalStore(subscribe, getState)
      const inputRef = React.useRef(null)

      React.useEffect(() => {
        if (current.open) loadStatus(sessionId)
      }, [current.open, sessionId])

      React.useEffect(() => {
        if (!current.open) return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape') close()
        }
        globalThis.addEventListener?.('keydown', onKeyDown)
        inputRef.current?.focus?.()
        return () => globalThis.removeEventListener?.('keydown', onKeyDown)
      }, [current.open])

      if (!current.open) return null

      const hits = current.result?.hits ?? []
      const selected = hits.filter((_, index) => !current.excluded.includes(index))
      const citation = buildCitationText(current.result, current.excluded)
      // Collections that can still be attached, in list order.
      const available = current.collections.filter((name) => !current.attached.includes(name))

      return h('div', { className: 'dsh-kb-panel', role: 'dialog', 'aria-label': '引用知识库' }, [
        h('div', { className: 'dsh-kb-title', key: 'title' }, [
          h('span', { key: 'label' }, `引用知识库${current.result ? ` · ${current.result.collection}` : ''}`),
          h('button', { type: 'button', className: 'dsh-kb-close', key: 'close', onClick: close }, '关闭'),
        ]),
        h('div', { className: 'dsh-kb-field', key: 'collection-field' }, [
          h('span', { className: 'dsh-kb-label', key: 'label' },
            `知识库集合（已引用 ${current.attached.length} / 最多 8 个）`),
          h('div', { className: 'dsh-kb-row', key: 'select-row' }, [
            h('select', {
              key: 'collection',
              value: current.collection,
              disabled: current.collectionsPhase === 'loading' || current.pending,
              onChange: (event) => patch({ collection: event.target.value }),
            }, current.collectionsPhase === 'loading'
              ? [h('option', { key: 'loading' }, '读取 collection…')]
              : available.length
                ? available.map((name) => h('option', { value: name, key: name }, name))
                : [h('option', { key: 'all' },
                    current.collections.length ? '全部已引用' : '没有可用 collection')]),
            h('button', {
              type: 'button',
              className: 'dsh-kb-primary',
              key: 'attach-button',
              disabled: current.pending || !current.collection || current.attached.includes(current.collection),
              onClick: () => attach(sessionId, current.collection),
            }, current.pending ? '处理中…' : '添加引用'),
          ]),
          current.attached.length
            ? h('div', { className: 'dsh-kb-row', key: 'attached' },
              current.attached.map((name) => h('span', { className: 'dsh-kb-chip', key: name }, [
                h('span', { className: 'dsh-kb-dot', key: 'dot' }),
                h('span', { key: 'name' }, name),
                h('button', {
                  type: 'button',
                  className: 'dsh-kb-chip-x',
                  key: 'x',
                  title: `取消引用 ${name}`,
                  disabled: current.pending,
                  onClick: () => detach(sessionId, name),
                }, '×'),
              ])))
            : h('p', { className: 'dsh-kb-hint', key: 'empty-attach' },
              '还没有引用集合。选一个集合后点「添加引用」，可以连续添加多个。'),
          current.attached.length
            ? h('div', { className: 'dsh-kb-row', key: 'attach-actions' }, [
                h('button', {
                  type: 'button',
                  className: 'dsh-kb-ghost',
                  key: 'clear',
                  disabled: current.pending,
                  onClick: () => detach(sessionId),
                }, '全部取消'),
                h('span', { className: 'dsh-kb-hint', key: 'note' }, '模型回答前会先检索这些集合'),
              ])
            : null,
          current.attachMessage
            ? h('p', { className: 'dsh-kb-error', key: 'attach-message' }, current.attachMessage)
            : null,
        ]),
        current.collectionsMessage
          ? h('p', { className: 'dsh-kb-error', key: 'collections-message' }, current.collectionsMessage)
          : null,
        h('div', { className: 'dsh-kb-divider', key: 'divider' }),
        h('p', { className: 'dsh-kb-hint', key: 'hint' },
          '可选：手动检索一次，把片段直接插入输入框（中文用空格分隔词组，整句往往零命中）。'),
        h('div', { className: 'dsh-kb-row', key: 'row' }, [
          h('input', {
            key: 'input',
            ref: inputRef,
            value: current.query,
            placeholder: '例如：稀疏向量 稠密向量',
            onChange: (event) => patch({ query: event.target.value }),
            onKeyDown: (event) => {
              if (event.key === 'Enter') search(current.query)
            },
          }),
          h('button', {
            key: 'search',
            type: 'button',
            className: 'dsh-kb-button',
            disabled: current.phase === 'loading' || !current.query.trim(),
            onClick: () => search(current.query),
          }, current.phase === 'loading' ? '检索中…' : '检索'),
        ]),
        current.phase === 'error' ? h('p', { className: 'dsh-kb-error', key: 'error' }, current.message) : null,
        current.phase === 'done' && hits.length === 0
          ? h('p', { className: 'dsh-kb-hint', key: 'empty' }, '没有命中。试试更短的关键词，用空格分隔。')
          : null,
        hits.length
          ? h('div', { className: 'dsh-kb-list', key: 'list' }, hits.map((hit, index) => h('label', {
            className: 'dsh-kb-hit',
            key: String(hit.id ?? index),
          }, [
            h('input', {
              type: 'checkbox',
              key: 'check',
              checked: !current.excluded.includes(index),
              onChange: (event) => patch({
                excluded: event.target.checked
                  ? current.excluded.filter((value) => value !== index)
                  : [...current.excluded, index],
              }),
            }),
            h('span', { className: 'dsh-kb-score', key: 'score' },
              Number.isFinite(hit.score) ? hit.score.toFixed(2) : '—'),
            h('span', { key: 'text' }, String(hit.text ?? '').replace(/\s+/g, ' ').slice(0, PREVIEW_CHARS)),
          ])))
          : null,
        current.message ? h('p', { className: 'dsh-kb-hint', key: 'message' }, current.message) : null,
        h('div', { className: 'dsh-kb-actions', key: 'actions' }, [
          h('button', {
            type: 'button',
            className: 'dsh-kb-button',
            key: 'insert',
            disabled: !citation,
            onClick: () => insert(citation, current.span, inputActions),
          }, selected.length ? `插入 ${selected.length} 条引用` : '插入引用'),
        ]),
      ])
    }

    return {
      name: 'dsh-milvus-kb',
      inject: ['slots'],
      apply(ctx) {
        installStyles(ctx)
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register(
          { name: 'conversation.input.left', id: 'milvus-kb-trigger', order: 40, label: '知识库' },
          KbTrigger,
        ))
        ctx.slots.inject('conversation.input.overlay', () => ctx.slots.register(
          { name: 'conversation.input.overlay', id: 'milvus-kb-panel', order: 40, label: '引用知识库' },
          KbPanel,
        ))
      },
    }
  },
})
