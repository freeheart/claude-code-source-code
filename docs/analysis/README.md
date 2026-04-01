# Claude Code 源码分析（`docs/analysis`）

本目录存放对仓库 `@anthropic-ai/claude-code-source`（Claude Code v2.1.88 反编译/开源研究树）的**中文架构与阅读笔记**，与 `docs/zh/`、`docs/en/` 中网友撰写的专题分析互补。

### 文档阅读顺序（建议）

```mermaid
flowchart LR
  A["README 本页"] --> B["项目分析总结"]
  B --> C["从源码构建详解"]
  C --> D["补丁与运行时差异"]
  B --> E["源码注释说明"]
  A --> F["持续分析与维护计划"]
  B --> ZH["docs/zh 专题"]
```

| 文档 | 内容 |
|------|------|
| [项目分析总结.md](./项目分析总结.md) | 总览：定位、启动链路、`src/` 顶层目录职责、构建脚本、子系统导读 |
| [源码注释说明.md](./源码注释说明.md) | `src/` / `scripts/` 中文 JSDoc 的添加策略与局限性说明 |
| [从源码构建详解.md](./从源码构建详解.md) | Node + esbuild 打出 `dist/cli.js` 的命令、四阶段流程、自检与官方产物差异 |
| [本仓库补丁与运行时差异.md](./本仓库补丁与运行时差异.md) | 相对上游的构建补丁、互操作层（如 `color-diff-napi`、OpenTelemetry）、自动桩与能力边界 |
| [GitHub-仓库展示与传播建议.md](./GitHub-仓库展示与传播建议.md) | 合规前提下优化 About/Topics/README 结构，便于检索与正当传播（非刷量） |
| [持续分析与维护计划.md](./持续分析与维护计划.md) | 长期更新节奏、维护闭环与文档分层（含 Mermaid 总图） |

---

*文档正文使用中文撰写。以下为版权声明。*

MIT License — 分析文档正文：Copyright (c) Jinzhu.Zhang 张金柱（网名：freeheart1977）星光。  
Claude Code 原始源码版权归 Anthropic PBC 及相应许可方所有；本分析不主张对上游代码的版权。
