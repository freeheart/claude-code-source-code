/**
 * @fileoverview 受保护命名空间检测（内部 `USER_TYPE === 'ant'` 路径）；外部构建中恒为 false。
 *
 * @license MIT
 * @copyright Jinzhu.Zhang 张金柱（网名：freeheart1977）星光
 */

/**
 * @returns 当前进程是否在「受保护命名空间」中（公开构建始终为 false）
 */
export function checkProtectedNamespace(): boolean {
  return false
}
