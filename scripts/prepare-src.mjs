#!/usr/bin/env node
/**
 * @fileoverview **构建前** 就地改写 `src/`：把 Bun 专有符号换成本仓库可类型检查、可在 Node 侧理解的形态。
 *
 * 【做什么】
 * - 将 `import { feature } from 'bun:bundle'` 重定向到 `src/stubs/bun-bundle.js`（相对深度按文件深度自动补 `../`）。
 * - 将 `MACRO.VERSION` 等宏占位符替换为字符串字面量，便于 `tsc --noEmit`。
 * - 按需生成 `stubs/bun-ffi.ts`、`stubs/global.d.ts` 等声明/桩文件。
 *
 * 【注意】本脚本 **直接修改 `src/`**（与 `build.mjs` 先复制到 `build-src` 的策略不同）；运行前请自行版本管理。
 *
 * 【用法】`npm run prepare-src` 或 `node scripts/prepare-src.mjs`
 *
 * @license MIT
 * @copyright 中文注释补充：Jinzhu.Zhang 张金柱（网名：freeheart1977）星光
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SRC = path.join(ROOT, 'src')

const VERSION = '2.1.88'

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * 递归收集目录下的 `.ts` / `.tsx` 源文件。
 * @param {string} dir 根目录
 * @param {string} [ext] 兼容参数（实现中同时包含 `.tsx`）
 * @returns {string[]} 绝对路径列表
 */
function walk(dir, ext = '.ts') {
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory() && entry.name !== 'node_modules') {
      results.push(...walk(full, ext))
    } else if (entry.name.endsWith(ext) || entry.name.endsWith('.tsx')) {
      results.push(full)
    }
  }
  return results
}

/**
 * 对单个源文件应用 `bun:bundle` 与 `MACRO` 替换；有变更则写回磁盘。
 * @param {string} filePath 绝对路径
 * @returns {boolean} 是否写入了变更
 */
function patchFile(filePath) {
  let src = fs.readFileSync(filePath, 'utf8')
  let changed = false

  // 1. Replace `import { feature } from 'bun:bundle'` / `"bun:bundle"`
  if (src.includes("from 'bun:bundle'") || src.includes('from "bun:bundle"')) {
    src = src.replace(/import\s*\{\s*feature\s*\}\s*from\s*['"]bun:bundle['"]/g,
      "import { feature } from '../stubs/bun-bundle.js'")
    // Fix relative depth based on file location
    const rel = path.relative(SRC, path.dirname(filePath))
    const depth = rel ? '../'.repeat(rel.split('/').length) : ''
    if (depth) {
      src = src.replace("from '../stubs/bun-bundle.js'", `from '${depth}stubs/bun-bundle.js'`)
    }
    changed = true
  }

  // 2. Replace MACRO.X with string literals
  const macroReplacements = {
    'MACRO.VERSION': `'${VERSION}'`,
    'MACRO.BUILD_TIME': `'${new Date().toISOString()}'`,
    'MACRO.FEEDBACK_CHANNEL': `'https://github.com/anthropics/claude-code/issues'`,
    'MACRO.ISSUES_EXPLAINER': `'https://github.com/anthropics/claude-code/issues/new/choose'`,
    'MACRO.NATIVE_PACKAGE_URL': `'@anthropic-ai/claude-code'`,
    'MACRO.PACKAGE_URL': `'@anthropic-ai/claude-code'`,
    'MACRO.VERSION_CHANGELOG': `''`,
  }

  for (const [macro, replacement] of Object.entries(macroReplacements)) {
    if (src.includes(macro)) {
      // Don't replace inside strings
      src = src.replace(new RegExp(`(?<![\\w'"])${macro.replace('.', '\\.')}(?![\\w'" ])`, 'g'), replacement)
      changed = true
    }
  }

  if (changed) {
    fs.writeFileSync(filePath, src, 'utf8')
    return true
  }
  return false
}

// ── Main ─────────────────────────────────────────────────────────────────────

console.log('🔧 Preparing source files...\n')

const files = walk(SRC)
let patched = 0

for (const file of files) {
  if (patchFile(file)) {
    patched++
    console.log(`  patched: ${path.relative(ROOT, file)}`)
  }
}

// Create stub for bun:ffi (only used in upstreamproxy)
const ffiStub = path.join(ROOT, 'stubs', 'bun-ffi.ts')
if (!fs.existsSync(ffiStub)) {
  fs.writeFileSync(ffiStub, `// Stub for bun:ffi — not available outside Bun runtime\nexport const ffi = {} as any\nexport function dlopen() { return {} }\n`)
  console.log('  created: stubs/bun-ffi.ts')
}

// Create global MACRO type declaration
const macroDecl = path.join(ROOT, 'stubs', 'global.d.ts')
fs.writeFileSync(macroDecl, `// Global compile-time macros (normally injected by Bun bundler)
declare const MACRO: {
  VERSION: string
  BUILD_TIME: string
  FEEDBACK_CHANNEL: string
  ISSUES_EXPLAINER: string
  NATIVE_PACKAGE_URL: string
  PACKAGE_URL: string
  VERSION_CHANGELOG: string
}
`)
console.log('  created: stubs/global.d.ts')

console.log(`\n✅ Patched ${patched} / ${files.length} source files`)
