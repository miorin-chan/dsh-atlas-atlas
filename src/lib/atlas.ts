// Stable product order. A topic is a directory entry, independent of the npm package layout.
export const topics = ['workspace', 'session', 'list', 'continuity', 'visual', 'plugin', 'mobile', 'runtime', 'voice'] as const
export type Topic = typeof topics[number]
