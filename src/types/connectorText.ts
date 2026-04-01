/**
 * @fileoverview Connector 文本块类型（上游 feature 门控模块中的类型；公开源码中缺失，此处为最小可编译实现）。
 *
 * 【说明】`feature('CONNECTOR_TEXT')` 在开源构建中通常为 false，本类型仅满足类型检查与少量分支。
 *
 * @license MIT
 * @copyright Jinzhu.Zhang 张金柱（网名：freeheart1977）星光
 */

/** Anthropic 流式/消息中的 connector 文本块 */
export type ConnectorTextBlock = {
  type: 'connector_text'
  connector_text: string
}

/** 流式 delta 中的 connector 片段 */
export type ConnectorTextDelta = {
  type: 'connector_text_delta'
  text?: string
}

/**
 * @param b 任意内容块
 * @returns 是否为 connector 文本块
 */
export function isConnectorTextBlock(b: unknown): b is ConnectorTextBlock {
  return (
    typeof b === 'object' &&
    b !== null &&
    (b as { type?: string }).type === 'connector_text'
  )
}
