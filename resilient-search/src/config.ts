import type { SearchConfig } from "./types.js"

/**
 * 配置错误用于区分“尚未配置搜索服务”和普通网络错误。
 */
export class SearchConfigError extends Error {
  readonly code = "INVALID_CONFIG"

  constructor(message: string) {
    super(message)
    this.name = "SearchConfigError"
  }
}

/**
 * 读取限定范围内的整数环境变量，并在启动工具时尽早暴露错误配置。
 */
function readInteger(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  const raw = env[name]?.trim()
  if (!raw) return fallback

  const value = Number(raw)
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new SearchConfigError(
      `${name} 必须是 ${minimum} 到 ${maximum} 之间的整数`,
    )
  }
  return value
}

/**
 * 从环境变量生成不可变的搜索配置，并校验 URL 协议。
 */
export function loadSearchConfig(env: NodeJS.ProcessEnv = process.env): SearchConfig {
  const baseUrl = env.SEARCH_API_BASE_URL?.trim()
  if (!baseUrl) {
    throw new SearchConfigError("未配置 SEARCH_API_BASE_URL")
  }

  let parsedUrl: URL
  try {
    parsedUrl = new URL(baseUrl)
  } catch {
    throw new SearchConfigError("SEARCH_API_BASE_URL 不是有效 URL")
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new SearchConfigError("SEARCH_API_BASE_URL 只支持 http 或 https")
  }

  return {
    baseUrl: parsedUrl.toString(),
    apiKey: env.SEARCH_API_KEY?.trim() || null,
    timeoutMs: readInteger(env, "SEARCH_TIMEOUT_MS", 10_000, 100, 60_000),
    maxRetries: readInteger(env, "SEARCH_MAX_RETRIES", 2, 0, 5),
    retryBaseDelayMs: readInteger(
      env,
      "SEARCH_RETRY_BASE_MS",
      250,
      0,
      10_000,
    ),
  }
}
