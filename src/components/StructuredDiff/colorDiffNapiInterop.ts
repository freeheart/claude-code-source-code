/**
 * @fileoverview 在 ESM bundle 中加载 `color-diff-napi`（CommonJS 原生模块），避免 `import { … }` 命名导出失败。
 * @license MIT . Copyright by Jinzhu.Zhang 张金柱（网名：freeheart1977） 星光
 */

import { createRequire } from 'node:module'
import type { SyntaxTheme } from 'color-diff-napi'

const require = createRequire(import.meta.url)

/** @internal */
const mod = require('color-diff-napi') as typeof import('color-diff-napi')

export const ColorDiff = mod.ColorDiff
export const ColorFile = mod.ColorFile
export const getSyntaxTheme = mod.getSyntaxTheme
export type { SyntaxTheme }
