/**
 * @fileoverview 子命令实现：各 slash command 或 `claude <cmd>` 的入口与处理。
 *
 * 【模块路径】`src/commands/plan/index.ts`
 *
 * 【说明】本段为中文阅读辅助，不改变行为。上游构建使用 Bun 的 `feature()`、`MACRO` 等；
 * 在本仓库的 Node/esbuild 流程中可能被替换、剔除或打桩，以实际构建脚本为准。
 */

import type { Command } from '../../commands.js'

const plan = {
  type: 'local-jsx',
  name: 'plan',
  description: 'Enable plan mode or view the current session plan',
  argumentHint: '[open|<description>]',
  load: () => import('./plan.js'),
} satisfies Command

export default plan
