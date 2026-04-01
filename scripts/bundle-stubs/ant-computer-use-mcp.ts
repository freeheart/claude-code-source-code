/**
 * @fileoverview 占位：`@ant/computer-use-mcp`（未发布 npm）；满足静态 import 与类型引用。
 *
 * @license MIT
 * @copyright Jinzhu.Zhang 张金柱（网名：freeheart1977）星光
 */

export function bindSessionContext(): void {}
export type ComputerUseSessionContext = Record<string, never>
export type CuCallToolResult = unknown
export type CuPermissionRequest = Record<string, unknown>
export type CuPermissionResponse = Record<string, unknown>
export const DEFAULT_GRANT_FLAGS = {}
export type ScreenshotDims = { width: number; height: number }

export type ComputerExecutor = Record<string, never>
export type DisplayGeometry = Record<string, never>
export type FrontmostApp = Record<string, never>
export type InstalledApp = Record<string, never>
export type ResolvePrepareCaptureResult = Record<string, never>
export type RunningApp = Record<string, never>
export type ScreenshotResult = Record<string, never>

export const API_RESIZE_PARAMS = {}
export function targetImageSize(): { width: number; height: number } {
  return { width: 0, height: 0 }
}

export function buildComputerUseTools(): never[] {
  return []
}

export function createComputerUseMcpServer(): { close?: () => Promise<void> } {
  return {}
}
