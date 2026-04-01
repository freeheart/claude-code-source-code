/**
 * @fileoverview filePersistence 共享类型（上游缺失文件补全）。
 *
 * @license MIT
 * @copyright Jinzhu.Zhang 张金柱（网名：freeheart1977）星光
 */

export const OUTPUTS_SUBDIR = 'outputs'
export const FILE_COUNT_LIMIT = 1000
export const DEFAULT_UPLOAD_CONCURRENCY = 5

/** 回合开始时间戳（毫秒） */
export type TurnStartTime = number

export type PersistedFile = { filename: string; file_id: string }
export type FailedPersistence = { filename: string; error: string }
export type FilesPersistedEventData = {
  files: PersistedFile[]
  failed: FailedPersistence[]
}
