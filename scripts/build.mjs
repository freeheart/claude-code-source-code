#!/usr/bin/env node
/**
 * @fileoverview 使用 esbuild **程序化 API** 将 `build-src/` 打成单文件 `dist/cli.js`（Windows / POSIX 通用）。
 *
 * 【要点】复制 `src/` + `stubs/`、`feature()`/`MACRO` 替换、`src/…` 路径插件、`@ant/*` alias、迭代补桩。
 *
 * @license MIT
 * @copyright 中文注释补充：Jinzhu.Zhang 张金柱（网名：freeheart1977）星光
 */

import { execFileSync, execSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile, cp, stat } from 'node:fs/promises'
import path, { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const VERSION = '2.1.88'
const BUILD = join(ROOT, 'build-src')
const ENTRY = join(BUILD, 'entry.ts')
const STUBS_DIR = join(__dirname, 'bundle-stubs')
const OUT_FILE = join(ROOT, 'dist', 'cli.js')
const SRC_ROOT = join(BUILD, 'src')

const MACROS = {
  'MACRO.VERSION': `'${VERSION}'`,
  'MACRO.BUILD_TIME': `''`,
  'MACRO.FEEDBACK_CHANNEL': `'https://github.com/anthropics/claude-code/issues'`,
  'MACRO.ISSUES_EXPLAINER': `'https://github.com/anthropics/claude-code/issues/new/choose'`,
  'MACRO.FEEDBACK_CHANNEL_URL': `'https://github.com/anthropics/claude-code/issues'`,
  'MACRO.ISSUES_EXPLAINER_URL': `'https://github.com/anthropics/claude-code/issues/new/choose'`,
  'MACRO.NATIVE_PACKAGE_URL': `'@anthropic-ai/claude-code'`,
  'MACRO.PACKAGE_URL': `'@anthropic-ai/claude-code'`,
  'MACRO.VERSION_CHANGELOG': `''`,
}

/**
 * @param {string} dir
 */
async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory() && e.name !== 'node_modules') yield* walk(p)
    else yield p
  }
}

/** @param {string} p */
async function fexists(p) {
  try {
    await stat(p)
    return true
  } catch {
    return false
  }
}

/**
 * 将 `src/foo.js` 解析为 `build-src/src` 下真实 .ts/.tsx/.js 路径。
 * @param {string} specifier
 * @param {string} srcRoot
 * @returns {string | null}
 */
function resolveSrcSpecifier(specifier, srcRoot) {
  if (!specifier.startsWith('src/')) return null
  let rel = specifier.slice(4)
  if (rel.endsWith('.js')) rel = rel.slice(0, -3)
  if (rel.endsWith('.mjs')) rel = rel.slice(0, -4)

  const asFile = (base) => {
    const cands = [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      `${base}.js`,
      `${base}.mjs`,
    ]
    for (const c of cands) {
      if (existsSync(c) && statSync(c).isFile()) return c
    }
    return null
  }

  let hit = asFile(join(srcRoot, rel))
  if (hit) return hit

  const dirPath = join(srcRoot, rel)
  if (existsSync(dirPath) && statSync(dirPath).isDirectory()) {
    for (const ext of ['ts', 'tsx']) {
      const idx = join(dirPath, `index.${ext}`)
      if (existsSync(idx)) return idx
    }
  }
  return null
}

/** @param {string} srcRoot */
function srcAliasPlugin(srcRoot) {
  return {
    name: 'resolve-src-prefix',
    setup(build) {
      build.onResolve({ filter: /^src\// }, (args) => {
        const hit = resolveSrcSpecifier(args.path, srcRoot)
        if (hit) return { path: hit }
        return undefined
      })
    },
  }
}

/** 将任意 bun-bundle.js 引用解析到仓库根目录 stubs/bun-bundle.ts */
function bunBundleResolvePlugin() {
  return {
    name: 'bun-bundle-alias',
    setup(build) {
      build.onResolve({ filter: /bun-bundle\.js$/ }, () => ({
        path: join(ROOT, 'stubs', 'bun-bundle.ts'),
      }))
    },
  }
}

/**
 * 非相对、非绝对、非 `src/` 别名路径的 import，一律按 npm 包处理（含 `pkg/subpath`）。
 * @param {string} spec
 */
function isBareNpmSpecifier(spec) {
  if (spec.startsWith('.') || spec.startsWith('/')) return false
  if (spec === 'src' || spec.startsWith('src/')) return false
  return true
}

/**
 * 根据 esbuild 报错写入缺失的相对路径模块桩。
 * @param {import('esbuild').Message[]} errors
 * @param {string} buildDir `build-src` 绝对路径（与 esbuild absWorkingDir 一致）
 * @param {string} srcRoot `build-src/src` 绝对路径
 * @returns {{ stubCount: number, npmPackages: Set<string> }}
 */
async function stubsFromEsbuildErrors(errors, buildDir, srcRoot) {
  const npmPackages = new Set()
  let stubCount = 0
  const norm = (p) => p.replace(/\\/g, '/').toLowerCase()

  async function writeStubAt(outPath, spec) {
    if (/\.(txt|md)$/.test(outPath)) {
      if (existsSync(outPath)) return
      await mkdir(dirname(outPath), { recursive: true }).catch(() => {})
      await writeFile(outPath, '', 'utf8')
      stubCount++
      return
    }
    if (outPath.endsWith('.json')) {
      if (existsSync(outPath)) return
      await mkdir(dirname(outPath), { recursive: true }).catch(() => {})
      await writeFile(outPath, '{}', 'utf8')
      stubCount++
      return
    }
    if (outPath.endsWith('.js')) {
      outPath = outPath.slice(0, -3) + '.ts'
    } else if (!/\.[tj]sx?$/.test(outPath)) {
      outPath += '.ts'
    }
    if (existsSync(outPath)) return
    await mkdir(dirname(outPath), { recursive: true }).catch(() => {})
    const baseName = path.basename(outPath).replace(/\.[tj]sx?$/, '')
    const safe = baseName.replace(/[^a-zA-Z0-9_$]/g, '_') || 'stub'
    const body = `// Auto-generated stub: ${spec}\nexport function ${safe}() { return undefined }\nexport const ${safe}Stub = {}\nexport default ${safe}\n`
    await writeFile(outPath, body, 'utf8')
    stubCount++
  }

  for (const er of errors || []) {
    const t = er.text || ''
    const m = t.match(/Could not resolve "([^"]+)"/)
    if (!m) continue
    const spec = m[1]
    const locFile = er.location?.file

    if (isBareNpmSpecifier(spec)) {
      npmPackages.add(spec)
      continue
    }

    /** `src/foo.js` 与 importer 无关，始终相对 src 根目录 */
    if (spec === 'src' || spec.startsWith('src/')) {
      const hit = resolveSrcSpecifier(spec, srcRoot)
      if (hit && existsSync(hit)) continue
      let rel = spec.startsWith('src/') ? spec.slice(4) : ''
      if (rel.endsWith('.js')) rel = rel.slice(0, -3)
      if (rel.endsWith('.mjs')) rel = rel.slice(0, -4)
      const outPath = join(srcRoot, rel)
      await writeStubAt(outPath, spec)
      continue
    }

    if (!locFile) continue
    const absImporter = path.isAbsolute(locFile) ? locFile : path.resolve(buildDir, locFile)
    const importerDir = dirname(absImporter)
    const resolved = path.resolve(importerDir, spec)
    if (!norm(resolved).startsWith(norm(srcRoot))) continue
    if (existsSync(resolved) && statSync(resolved).isFile()) continue
    await writeStubAt(resolved, spec)
  }
  return { stubCount, npmPackages }
}

async function ensureEsbuild() {
  try {
    execSync('npx esbuild --version', { stdio: 'pipe', cwd: ROOT })
  } catch {
    console.log('📦 Installing esbuild...')
    execSync('npm install --save-dev esbuild', { cwd: ROOT, stdio: 'inherit' })
  }
}

// ── Phase 1
await rm(BUILD, { recursive: true, force: true })
await mkdir(BUILD, { recursive: true })
await cp(join(ROOT, 'src'), SRC_ROOT, { recursive: true })
await cp(join(ROOT, 'stubs'), join(BUILD, 'stubs'), { recursive: true })
console.log('✅ Phase 1: Copied src/ + stubs/ → build-src/')

// ── Phase 2
let transformCount = 0
for await (const file of walk(SRC_ROOT)) {
  if (!file.match(/\.[tj]sx?$/)) continue
  let src = await readFile(file, 'utf8')
  let changed = false

  if (/\bfeature\s*\(\s*['"][A-Z_]+['"]\s*\)/.test(src)) {
    src = src.replace(/\bfeature\s*\(\s*['"][A-Z_]+['"]\s*\)/g, 'false')
    changed = true
  }
  for (const [k, v] of Object.entries(MACROS)) {
    if (src.includes(k)) {
      src = src.replaceAll(k, v)
      changed = true
    }
  }
  if (src.includes("from 'bun:bundle'") || src.includes('from "bun:bundle"')) {
    src = src.replace(
      /import\s*\{\s*feature\s*\}\s*from\s*['"]bun:bundle['"];?\s*\n?/g,
      "// feature: replaced at build\n",
    )
    changed = true
  }
  if (src.includes("import '../global.d.ts'") || src.includes("import './global.d.ts'")) {
    src = src.replace(/import\s*['"][.\/]*global\.d\.ts['"];?\s*\n?/g, '')
    changed = true
  }
  if (changed) {
    await writeFile(file, src, 'utf8')
    transformCount++
  }
}
console.log(`✅ Phase 2: Transformed ${transformCount} files`)

// ── Phase 3
/** shebang 仅由 esbuild banner 注入，避免与 entry 合并后出现双行 #! 导致 Node ESM 解析失败 */
await writeFile(
  ENTRY,
  `import './src/entrypoints/cli.tsx'
`,
  'utf8',
)
console.log('✅ Phase 3: entry.ts')

await ensureEsbuild()
const esbuild = (await import('esbuild')).default

await mkdir(join(ROOT, 'dist'), { recursive: true })

/** 原生/可选：不打进 bundle，运行时从 node_modules 加载 */
const EXTERNAL = ['color-diff-napi', 'bun:ffi', 'bun:sqlite', 'bun:bundle', 'sharp']

const MAX_ROUNDS = 60
let succeeded = false

for (let round = 1; round <= MAX_ROUNDS; round++) {
  console.log(`\n🔨 Phase 4 round ${round}/${MAX_ROUNDS}: bundling...`)
  try {
    await esbuild.build({
      absWorkingDir: BUILD,
      entryPoints: [ENTRY],
      outfile: OUT_FILE,
      bundle: true,
      platform: 'node',
      target: 'node18',
      format: 'esm',
      sourcemap: true,
      logLevel: 'warning',
      loader: { '.md': 'text', '.txt': 'text' },
      packages: 'bundle',
      mainFields: ['module', 'main'],
      conditions: ['import', 'node', 'default'],
      nodePaths: [join(ROOT, 'node_modules')],
      banner: {
        js: `#!/usr/bin/env node\n// Claude Code v${VERSION} (source build)\n`,
      },
      alias: {
        '@ant/computer-use-mcp': join(STUBS_DIR, 'ant-computer-use-mcp.ts'),
        '@ant/computer-use-mcp/types': join(STUBS_DIR, 'ant-computer-use-mcp-types.ts'),
        '@ant/computer-use-mcp/sentinelApps': join(STUBS_DIR, 'ant-computer-use-mcp-sentinel.ts'),
        '@ant/computer-use-swift': join(STUBS_DIR, 'ant-computer-use-input-stub.ts'),
        '@ant/computer-use-input': join(STUBS_DIR, 'ant-computer-use-input-stub.ts'),
        '@ant/claude-for-chrome-mcp': join(STUBS_DIR, 'ant-chrome-mcp.ts'),
      },
      plugins: [bunBundleResolvePlugin(), srcAliasPlugin(SRC_ROOT)],
      external: EXTERNAL,
    })
    succeeded = true
    break
  } catch (e) {
    const errors = e?.errors || []
    const errText = errors.map((x) => x.text).join('\n')
    const { stubCount, npmPackages } = await stubsFromEsbuildErrors(errors, BUILD, SRC_ROOT)

    if (npmPackages.size > 0) {
      const pkgs = [...npmPackages].filter(
        (p) =>
          !p.startsWith('node:') &&
          !p.startsWith('.') &&
          !p.includes('..') &&
          !/\.[tj]sx?$/.test(p) &&
          !p.endsWith('.txt'),
      )
      console.log(`   📦 npm install (${pkgs.length}): ${pkgs.slice(0, 10).join(', ')}${pkgs.length > 10 ? '…' : ''}`)
      try {
        execFileSync('npm', ['install', ...pkgs], { cwd: ROOT, stdio: 'inherit' })
      } catch {
        console.log('   ⚠️  npm install failed; fix versions in package.json manually')
      }
    }

    console.log(`   Created ${stubCount} path stub(s)`)

    if (stubCount === 0 && npmPackages.size === 0) {
      console.log('❌ Unrecoverable (excerpt):')
      console.log(errText.split('\n').filter((l) => l.includes('Could not') || l.includes('error')).slice(0, 15).join('\n'))
      break
    }
  }
}

if (succeeded) {
  const st = await stat(OUT_FILE)
  console.log(`\n✅ Build OK: ${OUT_FILE}`)
  console.log(`   Size: ${(st.size / 1024 / 1024).toFixed(1)} MB`)
  console.log(`   Run: node "${OUT_FILE}" --version`)
} else {
  console.error('\n❌ Build failed. Inspect build-src/ and errors above.')
  process.exit(1)
}
