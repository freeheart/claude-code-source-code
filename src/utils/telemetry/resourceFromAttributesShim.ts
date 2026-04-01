/**
 * @fileoverview OpenTelemetry `@opentelemetry/resources` 新版已移除 `resourceFromAttributes`，用 `Resource` 构造兼容。
 *
 * @license MIT
 * @copyright Jinzhu.Zhang 张金柱（网名：freeheart1977）星光
 */

import { Resource } from '@opentelemetry/resources'

/**
 * @param attributes 资源属性
 */
export function resourceFromAttributes(
  attributes: Record<string, string | number | boolean | null | undefined>,
): Resource {
  const attrs = Object.fromEntries(
    Object.entries(attributes).filter(([, v]) => v != null),
  ) as Record<string, string | number | boolean>
  return new Resource(attrs)
}
