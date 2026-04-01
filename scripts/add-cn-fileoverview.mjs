#!/usr/bin/env node
/**
 * @fileoverview 为 `src/` 下尚未包含 `@fileoverview` 的 `.ts`/`.tsx` 文件批量插入中文模块头注释。
 *
 * 【用途】源码体量极大（约 1900+ 文件），手工逐文件写长注释不现实；本脚本按一级目录生成统一说明，
 * 便于检索与分层阅读。若需对单文件深入说明，可在其顶部手工扩展 JSDoc。
 *
 * 【用法】`node scripts/add-cn-fileoverview.mjs`
 *
 * @license MIT
 * @copyright 注释脚本：Jinzhu.Zhang 张金柱（网名：freeheart1977）星光 — 原 Anthropic 源码版权归上游所有
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SRC = path.join(ROOT, 'src')

/** @type {Record<string, string>} 一级目录 → 中文职责说明 */
const FOLDER_DESC = {
  assistant: '助手侧逻辑：与对话/任务协作相关的辅助能力。',
  bootstrap: '启动引导：初始化顺序、早期环境与依赖装配。',
  bridge: '桥接 / Remote Control：本地作为被控端与远端协同。',
  buddy: 'Buddy 相关交互与状态（产品内伙伴式体验）。',
  cli: 'CLI 壳层：参数解析、子命令分发、与 TUI 的衔接。',
  commands: '子命令实现：各 slash command 或 `claude <cmd>` 的入口与处理。',
  components: '终端 UI 组件：基于 Ink/React 的界面片段与控件。',
  constants: '常量与静态文案：提示词片段、固定配置键等。',
  context: '上下文组装：把工作区、历史、工具结果等拼成模型输入。',
  coordinator: '协调器：多会话、多任务或并行流的调度与合并。',
  entrypoints: '可执行入口：进程最外层，负责快路径与动态加载。',
  hooks: 'React/Ink 钩子：生命周期与跨组件状态桥接。',
  ink: 'Ink 渲染封装：终端布局、主题与渲染辅助。',
  keybindings: '快捷键定义与绑定解析。',
  memdir: '内存目录/记忆存储布局与访问（memdir 抽象）。',
  migrations: '配置与本地数据的版本迁移脚本。',
  moreright: '内部扩展能力（命名来自上游代码树）。',
  'native-ts': 'TypeScript 侧“原生”能力占位或与 native 模块的胶水层。',
  outputStyles: '输出样式：紧凑/详细等展示策略与格式化。',
  plugins: '插件系统：加载、生命周期与插件 API 边界。',
  query: '查询侧逻辑：用户问题解析、检索与预处理。',
  remote: '远程执行与同步：与远端环境、会话的通信面。',
  schemas: 'Zod/JSON Schema：请求、配置与工具参数的校验模型。',
  screens: '全屏/多步流程界面：向导式或大块 UI 流程。',
  server: '本地服务端：MCP、子进程协议或本地 RPC 等。',
  services: '后台服务：OAuth、设置同步、遥测、策略限制等横切能力。',
  skills: 'Skills：bundled/用户技能的发现、加载与执行边界。',
  stubs: '构建期占位：替代上游 Bun 专用模块（如 bun:bundle）的轻量实现，仅供 Node/esbuild 路径使用。',
  state: '全局与会话状态： reducer、store 或等价抽象。',
  tasks: '任务模型：后台任务、队列与进度表示。',
  tools: 'LLM 可调用工具：Bash、Edit、Glob 等具体 tool 实现。',
  types: '跨模块共享的 TypeScript 类型与枚举。',
  upstreamproxy: '上游代理：请求转发、鉴权头注入或与 API 网关交互。',
  utils: '通用工具库：字符串、路径、日志、配置、模型选择等横切函数。',
  vim: 'Vim 模式：动作、操作符、文本对象与状态机。',
  voice: '语音模式开关与相关集成。',
  daemon: '守护进程：监督器、worker 注册与长驻进程（若存在于 src）。',
  'environment-runner': 'BYOC / 环境运行器无头入口（若存在于 src）。',
  'self-hosted-runner': '自托管 Runner 与轮询 API（若存在于 src）。',
}

/**
 * 递归列出目录下所有 `.ts` / `.tsx` 文件。
 * @param {string} dir 根目录
 * @returns {string[]} 绝对路径列表
 */
function walkTs(dir) {
  const out = []
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    const st = fs.statSync(full)
    if (st.isDirectory()) {
      if (name === 'node_modules') continue
      out.push(...walkTs(full))
    } else if (name.endsWith('.ts') || name.endsWith('.tsx')) {
      out.push(full)
    }
  }
  return out
}

/**
 * 取相对 `src/` 的路径并规范化分隔符。
 * @param {string} abs 绝对路径
 * @returns {string} 使用 `/` 的相对路径
 */
function relPosix(abs) {
  return path.relative(SRC, abs).split(path.sep).join('/')
}

/**
 * 根据相对路径生成文件头 JSDoc 文本。
 * @param {string} relPosixPath `src/` 下的 posix 相对路径
 * @returns {string}
 */
function makeBlock(relPosixPath) {
  const seg = relPosixPath.split('/')[0] || 'misc'
  const folderText = FOLDER_DESC[seg] || `源码子目录「${seg}」；职责请结合文件名与 import 关系阅读。`
  return `/**
 * @fileoverview ${folderText}
 *
 * 【模块路径】\`src/${relPosixPath}\`
 *
 * 【说明】本段为中文阅读辅助，不改变行为。上游构建使用 Bun 的 \`feature()\`、\`MACRO\` 等；
 * 在本仓库的 Node/esbuild 流程中可能被替换、剔除或打桩，以实际构建脚本为准。
 */
`
}

/**
 * 若文件开头无 \`@fileoverview\`，在 shebang（若有）之后插入注释块。
 * @param {string} filePath 绝对路径
 * @returns {boolean} 是否写入
 */
function patchFile(filePath) {
  let raw = fs.readFileSync(filePath, 'utf8')
  if (raw.includes('@fileoverview')) return false

  let insert = makeBlock(relPosix(filePath))
  if (raw.startsWith('#!')) {
    const nl = raw.indexOf('\n')
    if (nl === -1) {
      raw = insert + '\n' + raw
    } else {
      raw = raw.slice(0, nl + 1) + '\n' + insert + raw.slice(nl + 1)
    }
  } else {
    raw = insert + (raw.startsWith('\n') ? '' : '\n') + raw
  }
  fs.writeFileSync(filePath, raw, 'utf8')
  return true
}

const files = walkTs(SRC)
let n = 0
for (const f of files) {
  if (patchFile(f)) n++
}
console.log(`✅ 已为 ${n} / ${files.length} 个文件添加 @fileoverview（已含标签的已跳过）`)
