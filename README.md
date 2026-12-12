# dsh-milvus-cn-improve

[![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/cell-xy/dsh-milvus-cn-improve)

**Milvus for DSH 的中文本地化分支**：修掉上游会让所有工具报错的会话绑定缺陷，补上国内向量模型，界面改为中文，并附赠一个「在对话框里引用知识库」的插件。

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库，并在该站展示插件信息。

---

## 一句话价值

装上它，DSH 里的 Agent 就能**稳定地**读取你本地或云端的 Milvus（列集合、看 schema、按主键/标量查、BM25 全文检索、语义检索、混合检索），并且不再出现「重启后工具全部报 `profile_unavailable`」。

## 为什么要有这个分支

上游 `@zilliz/dsh-milvus` 有一个会让功能整体失效的设计：

```js
// 上游 session-binding.mjs
if (hasUserMessage(session)) return undefined   // 只要会话里有用户消息，就永久失败
```

它只在「会话还没有任何 `user/message` 事件」的瞬间把目标部署快照进一个 `WeakMap`。一旦这次快照没发生（恢复历史会话、重启竞态、配置晚于会话创建），之后**每次**工具调用都返回 `undefined`，七个工具统一报
`profile_unavailable: This dsh session has no available Milvus deployment binding.`，而且同一个会话内无法自愈。

本分支把它换成一个纯函数：每次工具调用时从环境变量 / 配置文件 / DSH 设置解析目标，不再依赖会话。

## 功能

| 能力 | 说明 |
| --- | --- |
| 连接管理 | 本地 Milvus / Zilliz Cloud，可配置多个部署并指定默认 |
| 集合浏览 | 列出集合、查看字段、索引、行数、加载状态 |
| 标量查询 | 按主键取实体、按标量表达式过滤，**只读**，永不返回向量字段 |
| BM25 全文检索 | 走 Milvus 原生 BM25 Function，不需要任何外部 API Key |
| 语义检索 | 需要向量模型；支持 OpenAI / Gemini / Cohere / Voyage / Mistral / Jina / Together |
| 国内向量模型 | **阿里云百炼 DashScope、智谱 BigModel、硅基流动 SiliconFlow、本地 Ollama** |
| 混合检索 | 稠密 + BM25，RRF(k=60) 或加权融合 |

## 安装

已发布到 npm 后：

```bash
dsh plugin --profile web add dsh-milvus-cn-improve
```

仅源码安装（尚未发 npm 时）：

```bash
dsh plugin --profile web add github:cell-xy/dsh-milvus-cn-improve
```

安装后**重启 DSH 桌面端**，到「插件 → Milvus for DSH」里填连接信息。

可选：仓库里还带了第二个独立插件 `packages/dsh-milvus-kb`（对话输入框里的「知识库」按钮），单独安装：

```bash
dsh plugin --profile web add github:cell-xy/dsh-milvus-cn-improve#packages/dsh-milvus-kb
```

## 目标解析顺序

工具调用时按下列顺序解析 Milvus 目标，任何一项可用即可工作：

1. 环境变量 `MILVUS_ENDPOINT`（可配 `MILVUS_DATABASE`、`MILVUS_PROFILE_ID`、`MILVUS_PROFILE_NAME`）
2. JSON 配置文件：`MILVUS_CONFIG_FILE` 指定的路径，否则 `~/.dsh/milvus.local.json`
3. DSH 设置里 `activeProfileId` 对应的 profile（即上游行为，但去掉了会话门控）

配置文件示例：

```json
{ "endpoint": "http://127.0.0.1:19530", "database": "default" }
```

## 中文界面

设置卡的中文文案通过 `scripts/zh-pass.mjs` 做**引用锚定的批量替换**生成：只替换完整字符串字面量（`'连接'` 而不是裸词 `Connection`），否则会误伤 `embeddingModelsFor` 这类标识符。脚本会打印每条映射的命中次数，覆盖率可核对而非猜测。

当前覆盖设置卡的主要区块与语义检索面板共 73 处文案；少量保留英文的地方是模板字符串里的动态片段（如「· 1024 dimensions」）。若需要**中英双语切换**，正确做法是接入 DSH 客户端的 `locale` 服务（`ctx.locale.register` / `bind`）并维护词典，这是后续工作。

## 国内向量模型

四家都走 OpenAI 兼容协议，复用同一套 `bearerRequest`，没有引入新的传输层：

| 提供方 | provider | 模型 | 端点 |
| --- | --- | --- | --- |
| 阿里云百炼 | `dashscope` | `text-embedding-v4`、`text-embedding-v3` | `dashscope.aliyuncs.com/compatible-mode/v1/embeddings` |
| 智谱 BigModel | `zhipu` | `embedding-3`、`embedding-2` | `open.bigmodel.cn/api/paas/v4/embeddings` |
| 硅基流动 | `siliconflow` | `BAAI/bge-m3` | `api.siliconflow.cn/v1/embeddings` |
| 本地 Ollama | `ollama` | `bge-m3`、`nomic-embed-text` | `127.0.0.1:11434/v1/embeddings` |

两个刻意的取舍：DashScope 的兼容路由对 v3/v4 默认就是 1024 维，因此**不发送** `dimensions` 以避免未经验证的参数；智谱 `embedding-3` 默认 2048 维，对 1024 维字段必须显式传 `dimensions: 1024`。

⚠️ **向量空间必须匹配**：维度对得上不代表能检索。集合里已有的向量必须由**同一个模型**生成，否则会得到维度正确但语义错乱的结果且不会报错。判断办法：用候选模型检索一次并看分数，正确模型的相关结果 COSINE 通常在 0.5 以上，错误模型会贴近 0。

## 兼容与运行要求

- DSH 版本：`>= 0.2.0-rc.2 < 1.0.0-0`
- Node.js：`>= 22.19.0`
- 平台：Windows / macOS / Linux（DSH 桌面端或 Web 端）
- 需要一个可访问的 Milvus（默认 `http://127.0.0.1:19530`）

## 权限与外部服务

- **只读**：对外只暴露查询类工具，不写入、不删除、不建索引；工具从不返回向量字段。
- **凭据**：Milvus token 与向量模型 API Key 一律存入 DSH 凭据系统，不写入设置、不进入浏览器状态。
- **出网**：只有在你启用语义检索时，才会把**查询文本**发送给所选向量模型提供方；BM25 检索完全本地，不出网。
- **遥测**：插件自身不发送任何遥测。

## 与上游的差异（Apache-2.0 修改声明）

| 文件 | 改动 |
| --- | --- |
| `session-binding.mjs` | 会话绑定 → 无状态解析器（环境变量 / 配置文件 / DSH 设置） |
| `index.mjs` | 去掉 `agent/created` 绑定钩子，改为按调用解析目标 |
| `embedding-models.mjs` | 新增四家国内向量模型的宿主目录 |
| `embedding-provider.mjs` | 新增四家提供方的请求工厂 |
| `client.js` | 新增国内提供方的下拉选项与维度规则；界面中文化 |
| `packages/dsh-milvus-kb/` | 新增：对话输入框的知识库引用插件，可同时挂载多个集合（上限 8 个） |

其余文件与上游 `@zilliz/dsh-milvus` 0.1.5 完全一致。详见 [NOTICE](NOTICE)。

## 截图

> 以下截图均来自真实使用（DSH Windows 桌面端）。

<img src="docs/screenshots/screenshot-1.png" width="820" alt="引用知识库面板：选择集合、一键引用到本对话" />

<img src="docs/screenshots/screenshot-3.png" width="820" alt="已引用状态：绿色 chip + 取消引用，输入框按钮转绿" />

<img src="docs/screenshots/screenshot-2.png" width="820" alt="输入框工具行的「知识库」按钮（绿点表示已引用）" />

<img src="docs/screenshots/screenshot-4.png" width="820" alt="中文设置卡：连接、集合、高级设置" />

------



## 能力分类

**数据与知识** → 知识库检索
（也可归入 **记忆与上下文**）

## 开发

```bash
# 语法检查
node --check client.js
# 中文化覆盖报告（dry run，不写盘）
node scripts/zh-pass.mjs client.js --dry
```

## 许可证

[Apache-2.0](LICENSE)。本仓库是 `@zilliz/dsh-milvus` 的修改分支，原始版权归 Zilliz 所有，修改内容见 [NOTICE](NOTICE)。
