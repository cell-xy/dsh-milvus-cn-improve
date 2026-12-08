# 更新日志

## 0.1.0

首个公开版本，基于 `@zilliz/dsh-milvus` 0.1.5。

### 修复

- **会话绑定导致所有工具失效**：上游只在会话还没有任何用户消息时把目标部署快照进
  `WeakMap`，此后无法自愈，七个工具统一报 `profile_unavailable`。改为无状态解析器，
  每次调用按「环境变量 → JSON 配置文件 → DSH 设置」解析，不再依赖会话对象。
- **按调用解析**：去掉 `agent/created` 绑定钩子，切换目标后下一次调用即生效，
  不需要新开对话。

### 新增

- 国内向量模型：阿里云百炼 DashScope（`text-embedding-v4` / `v3`）、智谱 BigModel
  （`embedding-3` / `embedding-2`）、硅基流动（`BAAI/bge-m3`）、本地 Ollama
  （`bge-m3` / `nomic-embed-text`），全部走 OpenAI 兼容协议。
- 独立插件 `packages/dsh-milvus-kb`：在对话输入框加入「知识库」按钮，
  可把某个 Milvus 集合引用到当前会话，模型回答前会自动用 BM25 检索该集合。
- `scripts/zh-pass.mjs`：引用锚定的中文化批量替换工具，带覆盖率报告。

### 变更

- 设置卡界面中文化（73 处文案）。
- DashScope 请求不发送 `dimensions`（其兼容路由默认 1024 维）；智谱 `embedding-3`
  对 1024 维字段显式传 `dimensions`。

### 已知限制

- 语言目前为中文单语（非中英切换）；双语支持需接入 DSH 客户端 `locale` 服务。
- `dsh-milvus-kb` 的会话挂载状态保存在宿主内存中，重启应用或新开会话需要重新选择。
- 「模型回答前先检索」是系统提示约束，不是强制拦截。
